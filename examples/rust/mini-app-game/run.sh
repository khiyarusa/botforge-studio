#!/usr/bin/env sh
set -eu
cargo build --release
exec "./target/release/coin_dash_mini_app"
