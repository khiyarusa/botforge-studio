#!/usr/bin/env sh
set -eu
cargo build --release
exec "./target/release/bot_2d_sprite_game"
