// teloxide adapter: environment settings, polling or webhook, retries and logging.
use std::env;
use std::sync::Arc;
use std::time::{Duration, Instant};

use async_trait::async_trait;
use log::info;
use teloxide::prelude::*;
use teloxide::types::{
    CallbackQuery, ChatId, ChatPermissions, InlineKeyboardButton, InlineKeyboardMarkup,
    InputFile, KeyboardButton, KeyboardMarkup, MessageId, MessageReactionUpdated, PollAnswer,
    ReactionType, Recipient, UserId, WebAppInfo,
};
use teloxide::update_listeners;
use tokio::sync::Mutex;

use coin_dash_mini_app::{BotError, BotResult, Logic, SendOptions, Transport, User};


struct AppState {
    logic: Mutex<Logic>,
    min_interval: Duration,
}

fn recipient_from_text(chat_id: &str) -> Recipient {
    let trimmed = chat_id.trim();
    match trimmed.parse::<i64>() {
        Ok(id) => Recipient::Id(ChatId(id)),
        Err(_) => Recipient::ChannelUsername(trimmed.to_string()),
    }
}

struct TelegramTransport {
    bot: Bot,
    chat_id: ChatId,
    min_interval: Duration,
    incoming_message_id: Option<i32>,
    last_sent: Mutex<Option<Instant>>,
}

impl TelegramTransport {
    fn new(
        bot: Bot,
        chat_id: ChatId,
        min_interval: Duration,
        incoming_message_id: Option<i32>,
    ) -> Self {
        Self {
            bot,
            chat_id,
            min_interval,
            incoming_message_id,
            last_sent: Mutex::new(None),
        }
    }

    fn resolve_message_id(&self, message_id: &str) -> MessageId {
        match message_id.parse::<i32>() {
            Ok(value) => MessageId(value),
            Err(_) => MessageId(self.incoming_message_id.unwrap_or(0)),
        }
    }

    async fn execute_request<T, F, Fut>(&self, mut make: F) -> BotResult<T>
    where
        F: FnMut() -> Fut,
        Fut: std::future::IntoFuture<Output = Result<T, teloxide::RequestError>>,
    {
        for attempt in 0..3 {
            let last = *self.last_sent.lock().await;
            if let Some(last) = last {
                let elapsed = last.elapsed();
                if elapsed < self.min_interval {
                    tokio::time::sleep(self.min_interval - elapsed).await;
                }
            }
            match make().await {
                Ok(value) => {
                    *self.last_sent.lock().await = Some(Instant::now());
                    return Ok(value);
                }
                Err(teloxide::RequestError::RetryAfter(seconds)) if attempt < 2 => {
                    let wait = u64::from(seconds.seconds().min(30));
                    tokio::time::sleep(Duration::from_secs(wait)).await;
                }
                Err(error) => return Err(error.into()),
            }
        }
        unreachable!("request retry loop always returns")
    }
}

#[async_trait]
impl Transport for TelegramTransport {
    async fn send_message(&self, text: &str, options: &SendOptions) -> BotResult<()> {
        let keyboard = if options.buttons.is_empty() {
            None
        } else {
            Some(InlineKeyboardMarkup::new(vec![options
                .buttons
                .iter()
                .map(|button| {
                    InlineKeyboardButton::callback(button.text.clone(), button.payload.clone())
                })
                .collect::<Vec<_>>()]))
        };
        self.execute_request(|| {
            let mut request = self.bot.send_message(self.chat_id, text);
            if let Some(markup) = &keyboard {
                request = request.reply_markup(markup.clone());
            }
            request
        })
        .await
        .map(|_| ())
    }

    async fn send_mini_app(&self, text: &str, url: &str, button: &str) -> BotResult<()> {
        let valid_shape = url.starts_with("https://")
            && url.len() > 8
            && url.len() <= 2048
            && !url.chars().any(char::is_whitespace);
        let parsed = match url::Url::parse(url) {
            Ok(parsed) if valid_shape && parsed.scheme() == "https" => parsed,
            _ => {
                log::warn!("Mini app URL must be a public HTTPS address; message skipped.");
                return Ok(());
            }
        };
        let markup = InlineKeyboardMarkup::new(vec![vec![InlineKeyboardButton::web_app(
            button.to_string(),
            WebAppInfo { url: parsed },
        )]]);
        self.execute_request(|| {
            self.bot
                .send_message(self.chat_id, text)
                .reply_markup(markup.clone())
        })
        .await
        .map(|_| ())
    }

    async fn send_media(&self, kind: &str, url: &str, caption: &str) -> BotResult<()> {
        let parsed = url::Url::parse(url)
            .map_err(|error| BotError::Config(format!("Invalid media URL: {error}")))?;
        let input = InputFile::url(parsed);
        match kind {
            "video" => {
                self.execute_request(|| {
                    self.bot
                        .send_video(self.chat_id, input.clone())
                        .caption(caption.to_string())
                })
                .await
                .map(|_| ())
            }
            "document" => {
                self.execute_request(|| {
                    self.bot
                        .send_document(self.chat_id, input.clone())
                        .caption(caption.to_string())
                })
                .await
                .map(|_| ())
            }
            _ => {
                self.execute_request(|| {
                    self.bot
                        .send_photo(self.chat_id, input.clone())
                        .caption(caption.to_string())
                })
                .await
                .map(|_| ())
            }
        }
    }

    async fn send_keyboard(&self, text: &str, buttons: Vec<String>) -> BotResult<()> {
        let keyboard: Vec<Vec<KeyboardButton>> = buttons
            .iter()
            .map(|label| vec![KeyboardButton::new(label.clone())])
            .collect();
        let mut markup = KeyboardMarkup::new(keyboard);
        markup.resize_keyboard = true;
        self.execute_request(|| {
            self.bot
                .send_message(self.chat_id, text)
                .reply_markup(markup.clone())
        })
        .await
        .map(|_| ())
    }

    async fn edit_message(&self, message_id: &str, text: &str) -> BotResult<()> {
        let target = self.resolve_message_id(message_id);
        self.execute_request(|| {
            self.bot
                .edit_message_text(self.chat_id, target, text)
        })
        .await
        .map(|_| ())
    }

    async fn delete_message(&self, message_id: &str) -> BotResult<()> {
        let target = self.resolve_message_id(message_id);
        self.execute_request(|| self.bot.delete_message(self.chat_id, target))
            .await
            .map(|_| ())
    }

    async fn pin_message(&self, message_id: &str) -> BotResult<()> {
        let target = self.resolve_message_id(message_id);
        self.execute_request(|| self.bot.pin_chat_message(self.chat_id, target))
            .await
            .map(|_| ())
    }

    async fn send_to_channel(&self, chat_id: &str, text: &str) -> BotResult<()> {
        let target = recipient_from_text(chat_id);
        self.execute_request(|| self.bot.send_message(target.clone(), text))
            .await
            .map(|_| ())
    }

    async fn warn_user(&self, user: &User, reason: &str) -> BotResult<()> {
        let text = format!("Warning for {}: {}", user.name, reason);
        self.execute_request(|| self.bot.send_message(self.chat_id, text.clone()))
            .await
            .map(|_| ())
    }

    async fn mute_user(&self, user: &User, minutes: f64) -> BotResult<()> {
        self.execute_request(|| {
            let until = chrono::Utc::now()
                + chrono::Duration::minutes(minutes.max(1.0).trunc() as i64);
            self.bot
                .restrict_chat_member(
                    self.chat_id,
                    UserId(user.id as u64),
                    ChatPermissions::empty(),
                )
                .until_date(until)
        })
        .await
        .map(|_| ())
    }

    async fn ban_user(&self, user: &User, reason: &str) -> BotResult<()> {
        log::info!("Banning {}: {}", user.name, reason);
        self.execute_request(|| {
            self.bot
                .ban_chat_member(self.chat_id, UserId(user.id as u64))
        })
        .await
        .map(|_| ())
    }

    async fn set_role(&self, user: &User, role: &str) -> BotResult<()> {
        if role == "admin" {
            self.execute_request(|| {
                self.bot
                    .promote_chat_member(self.chat_id, UserId(user.id as u64))
            })
            .await
            .map(|_| ())
        } else {
            log::info!("Role for {} set to {}", user.name, role);
            Ok(())
        }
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
    let Some(from) = message.from.as_ref() else {
        return Ok(());
    };
    let mut trigger: Option<String> = None;
    let mut sender = from;
    let mut mini_app_data: Option<String> = None;
    if let Some(web_app) = message.web_app_data() {
        trigger = Some("[mini_app]".to_string());
        mini_app_data = Some(web_app.data.clone());
    } else if message.photo().is_some_and(|photos| !photos.is_empty()) {
        trigger = Some("[photo]".to_string());
    } else if message.document().is_some() {
        trigger = Some("[file]".to_string());
    } else if let Some(members) = message.new_chat_members() {
        if let Some(first) = members.first() {
            trigger = Some("[join]".to_string());
            sender = first;
        }
    } else if let Some(text) = message.text() {
        trigger = Some(text.to_string());
    }
    let Some(trigger) = trigger else {
        return Ok(());
    };
    let user = build_user(sender);
    let incoming_id = message.id.0;
    let transport = TelegramTransport::new(
        bot,
        message.chat.id,
        state.min_interval,
        Some(incoming_id),
    );
    let mut logic = state.logic.lock().await;
    logic
        .handle_message(&trigger, user, &transport, false, mini_app_data.as_deref())
        .await
}

async fn handle_callback(bot: Bot, query: CallbackQuery, state: Arc<AppState>) -> BotResult<()> {
    let Some(data) = query.data.clone() else {
        return Ok(());
    };
    let Some(message) = query.message.as_ref() else {
        return Ok(());
    };
    let chat_id = message.chat().id;
    let incoming_id = message.id().0;
    let user = build_user(&query.from);
    bot.answer_callback_query(query.id.clone()).await?;
    let transport = TelegramTransport::new(bot, chat_id, state.min_interval, Some(incoming_id));
    let mut logic = state.logic.lock().await;
    logic
        .handle_message(&data, user, &transport, true, None)
        .await
}

async fn handle_reaction(
    bot: Bot,
    reaction: MessageReactionUpdated,
    state: Arc<AppState>,
) -> BotResult<()> {
    let Some(from) = reaction.user() else {
        return Ok(());
    };
    let Some(emoji) = reaction.new_reaction.iter().find_map(|item| match item {
        ReactionType::Emoji { emoji } => Some(emoji.clone()),
        _ => None,
    }) else {
        return Ok(());
    };
    let user = build_user(from);
    let chat_id = reaction.chat.id;
    let incoming_id = reaction.message_id.0;
    let transport = TelegramTransport::new(bot, chat_id, state.min_interval, Some(incoming_id));
    let mut logic = state.logic.lock().await;
    logic
        .handle_message(&format!("[reaction] {emoji}"), user, &transport, false, None)
        .await
}

async fn handle_poll_answer(
    bot: Bot,
    answer: PollAnswer,
    state: Arc<AppState>,
) -> BotResult<()> {
    let Some(from) = answer.voter.user() else {
        return Ok(());
    };
    let user = build_user(from);
    let chat_id = ChatId(user.id);
    let transport = TelegramTransport::new(bot, chat_id, state.min_interval, None);
    let mut logic = state.logic.lock().await;
    logic
        .handle_message("[poll]", user, &transport, false, None)
        .await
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
        .branch(Update::filter_callback_query().endpoint(handle_callback))
        .branch(Update::filter_message_reaction_updated().endpoint(handle_reaction))
        .branch(Update::filter_poll_answer().endpoint(handle_poll_answer));
    info!("Starting bot: Coin dash mini app");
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
