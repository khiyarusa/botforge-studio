@echo off
cargo build --release
if errorlevel 1 exit /b %errorlevel%
target\release\coin_dash_mini_app.exe
