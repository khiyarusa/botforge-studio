// teloxide adapter: environment settings, polling or webhook, retries and logging.
use std::env;
use std::sync::Arc;
use std::time::{Duration, Instant};

use async_trait::async_trait;
use log::info;
use teloxide::prelude::*;
use teloxide::types::{CallbackQuery, ChatId, InlineKeyboardButton, InlineKeyboardMarkup};
use teloxide::update_listeners;
use tokio::sync::Mutex;

use welcome_bot::{BotError, BotResult, Logic, SendOptions, Transport, User};

struct AppState {
    logic: Mutex<Logic>,
    min_interval: Duration,
}

struct TelegramTransport {
    bot: Bot,
    chat_id: ChatId,
    min_interval: Duration,
    last_sent: Mutex<Option<Instant>>,
}

impl TelegramTransport {
    fn new(bot: Bot, chat_id: ChatId, min_interval: Duration) -> Self {
        Self {
            bot,
            chat_id,
            min_interval,
            last_sent: Mutex::new(None),
        }
    }
}

#[async_trait]
impl Transport for TelegramTransport {
    async fn send_message(&self, text: &str, options: &SendOptions) -> BotResult<()> {
        for attempt in 0..3 {
            let last = *self.last_sent.lock().await;
            if let Some(last) = last {
                let elapsed = last.elapsed();
                if elapsed < self.min_interval {
                    tokio::time::sleep(self.min_interval - elapsed).await;
                }
            }
            let mut request = self.bot.send_message(self.chat_id, text);
            if !options.buttons.is_empty() {
                let buttons: Vec<InlineKeyboardButton> = options
                    .buttons
                    .iter()
                    .map(|button| InlineKeyboardButton::callback(button.text.clone(), button.payload.clone()))
                    .collect();
                request = request.reply_markup(InlineKeyboardMarkup::new(vec![buttons]));
            }
            match request.await {
                Ok(_) => {
                    *self.last_sent.lock().await = Some(Instant::now());
                    return Ok(());
                }
                Err(teloxide::RequestError::RetryAfter(seconds)) if attempt < 2 => {
                    let wait = u64::from(seconds.seconds().min(30));
                    tokio::time::sleep(Duration::from_secs(wait)).await;
                }
                Err(error) => return Err(error.into()),
            }
        }
        unreachable!("send retry loop always returns")
    }
}

fn load_env_file() {
    let Ok(content) = std::fs::read_to_string(".env") else {
        return;
    };
    for raw_line in content.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let Some((key, value)) = line.split_once('=') else {
            continue;
        };
        let key = key.trim();
        let value = value.trim().trim_matches('"').trim_matches('\'');
        if !key.is_empty() && env::var_os(key).is_none() {
            env::set_var(key, value);
        }
    }
}

fn require_env(name: &str, placeholder: &str, message: &str) -> BotResult<String> {
    let value = env::var(name).unwrap_or_default().trim().to_string();
    if value.is_empty() || value == placeholder {
        return Err(BotError::Config(message.to_string()));
    }
    Ok(value)
}

fn build_user(from: &teloxide::types::User) -> User {
    User {
        id: from.id.0 as i64,
        name: from.full_name(),
        username: from.username.clone().unwrap_or_default(),
        is_admin: false,
    }
}

async fn handle_message(bot: Bot, message: Message, state: Arc<AppState>) -> BotResult<()> {
    let Some(text) = message.text() else {
        return Ok(());
    };
    let text = text.to_string();
    let Some(from) = message.from.as_ref() else {
        return Ok(());
    };
    let user = build_user(from);
    let transport = TelegramTransport::new(bot, message.chat.id, state.min_interval);
    let mut logic = state.logic.lock().await;
    logic.handle_message(&text, user, &transport, false).await
}

async fn handle_callback(bot: Bot, query: CallbackQuery, state: Arc<AppState>) -> BotResult<()> {
    let Some(data) = query.data.clone() else {
        return Ok(());
    };
    let Some(message) = query.message.as_ref() else {
        return Ok(());
    };
    let chat_id = message.chat().id;
    let user = build_user(&query.from);
    bot.answer_callback_query(query.id.clone()).await?;
    let transport = TelegramTransport::new(bot, chat_id, state.min_interval);
    let mut logic = state.logic.lock().await;
    logic.handle_message(&data, user, &transport, true).await
}

#[tokio::main]
async fn main() {
    if let Err(error) = run().await {
        eprintln!("Error: {error}");
        std::process::exit(1);
    }
}

async fn run() -> BotResult<()> {
    load_env_file();
    let log_level = env::var("LOG_LEVEL").unwrap_or_else(|_| "info".to_string()).to_lowercase();
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or(log_level)).init();
    let token = require_env(
        "TELEGRAM_BOT_TOKEN",
        "replace-me-with-your-bot-token",
        "Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and set your bot token.",
    )?;
    let min_interval = env::var("BOTFORGE_MIN_SEND_INTERVAL")
        .ok()
        .and_then(|value| value.trim().parse::<f64>().ok())
        .filter(|value| value.is_finite() && *value >= 0.0)
        .unwrap_or(0.05)
        .min(60.0);
    let state = Arc::new(AppState {
        logic: Mutex::new(Logic::new()),
        min_interval: Duration::from_secs_f64(min_interval),
    });
    let bot = Bot::new(&token);
    let handler = dptree::entry()
        .branch(Update::filter_message().endpoint(handle_message))
        .branch(Update::filter_callback_query().endpoint(handle_callback));
    info!("Starting bot: Welcome bot");
    let listener = update_listeners::polling_default(bot.clone()).await;
    let mut dispatcher = Dispatcher::builder(bot, handler)
        .dependencies(dptree::deps![state])
        .build();
    dispatcher
        .try_dispatch_with_listener(
            listener,
            LoggingErrorHandler::with_custom_text("An error from the update listener"),
        )
        .await?;
    Ok(())
}
