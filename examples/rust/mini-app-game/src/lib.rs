// Package entry point.
pub mod coin_dash_mini_app;

pub use coin_dash_mini_app::logic::Logic;
pub use coin_dash_mini_app::runtime::{
    BotError, BotResult, Button, IncomingMessage, SendOptions, TableRow, Transport, User,
    resolve_transport,
};
