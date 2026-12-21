// Package entry point.
pub mod discord_alerts;

pub use discord_alerts::logic::Logic;
pub use discord_alerts::runtime::{
    BotError, BotResult, Button, IncomingMessage, SendOptions, TableRow, Transport, User,
    resolve_transport,
};
