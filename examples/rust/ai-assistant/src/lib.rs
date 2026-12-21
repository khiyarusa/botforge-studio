// Package entry point.
pub mod ai_assistant;

pub use ai_assistant::logic::Logic;
pub use ai_assistant::runtime::{
    BotError, BotResult, Button, IncomingMessage, SendOptions, TableRow, Transport, User,
    resolve_transport,
};
