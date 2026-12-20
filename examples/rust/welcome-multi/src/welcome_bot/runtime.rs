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
}

#[derive(Debug, Error)]
pub enum BotError {
    #[error("configuration error: {0}")]
    Config(String),
    #[error("telegram request failed: {0}")]
    Telegram(#[from] teloxide::RequestError),
    #[error("webhook setup failed: {0}")]
    Webhook(String),
}

pub type BotResult<T> = Result<T, BotError>;
