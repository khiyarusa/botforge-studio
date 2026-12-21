// Package entry point.
pub mod json_automation;

pub use json_automation::logic::Logic;
pub use json_automation::runtime::{
    BotError, BotResult, Button, IncomingMessage, SendOptions, TableRow, Transport, User,
    resolve_transport,
};
