@echo off
cargo build --release
if errorlevel 1 exit /b %errorlevel%
target\release\bot_2d_sprite_game.exe
