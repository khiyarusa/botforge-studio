// Package entry point.
pub mod score_game;

pub use score_game::logic::Logic;
pub use score_game::database::Database;
pub use score_game::runtime::{
    BotError, BotResult, Button, IncomingMessage, SendOptions, TableRow, Transport, User,
    resolve_transport,
};
