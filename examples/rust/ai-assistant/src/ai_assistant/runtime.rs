// Shared data types, transport contract and typed errors for the generated bot.
use async_trait::async_trait;
use thiserror::Error;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct User {
    pub id: i64,
    pub name: String,
    pub username: String,
    pub is_admin: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Button {
    pub text: String,
    pub payload: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TableRow {
    pub key: String,
    pub value: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct IncomingMessage {
    pub id: String,
    pub text: String,
    pub sender: User,
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct SendOptions {
    pub buttons: Vec<Button>,
    pub reply_to: Option<String>,
}

#[async_trait]
pub trait Transport: Send + Sync {
    async fn send_message(&self, text: &str, options: &SendOptions) -> BotResult<()>;
    async fn send_mini_app(&self, _text: &str, _url: &str, _button: &str) -> BotResult<()> {
        Ok(())
    }
    async fn send_media(&self, _kind: &str, _url: &str, _caption: &str) -> BotResult<()> {
        Ok(())
    }
    async fn send_keyboard(&self, _text: &str, _buttons: Vec<String>) -> BotResult<()> {
        Ok(())
    }
    async fn edit_message(&self, _message_id: &str, _text: &str) -> BotResult<()> {
        Ok(())
    }
    async fn delete_message(&self, _message_id: &str) -> BotResult<()> {
        Ok(())
    }
    async fn pin_message(&self, _message_id: &str) -> BotResult<()> {
        Ok(())
    }
    async fn send_to_channel(&self, _chat_id: &str, _text: &str) -> BotResult<()> {
        Ok(())
    }
    async fn warn_user(&self, _user: &User, _reason: &str) -> BotResult<()> {
        Ok(())
    }
    async fn mute_user(&self, _user: &User, _minutes: f64) -> BotResult<()> {
        Ok(())
    }
    async fn ban_user(&self, _user: &User, _reason: &str) -> BotResult<()> {
        Ok(())
    }
    async fn set_role(&self, _user: &User, _role: &str) -> BotResult<()> {
        Ok(())
    }
}

#[derive(Debug, Error)]
pub enum BotError {
    #[error("configuration error: {0}")]
    Config(String),
    #[error("telegram request failed: {0}")]
    Telegram(#[from] teloxide::RequestError),
    #[error("webhook setup failed: {0}")]
    Webhook(String),
    #[error("database error: {0}")]
    Database(String),
}

pub type BotResult<T> = Result<T, BotError>;

pub fn resolve_transport(configured: &str, env_value: Option<&str>) -> String {
    let raw = env_value.map(str::to_string).unwrap_or_else(|| std::env::var("BOTFORGE_TRANSPORT").unwrap_or_default());
    let override_value = raw.trim().to_ascii_lowercase();
    if override_value == "polling" || override_value == "webhook" {
        return override_value;
    }
    if configured == "webhook" { "webhook".to_string() } else { "polling".to_string() }
}

