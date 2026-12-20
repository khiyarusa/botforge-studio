@echo off
cargo build --release
if errorlevel 1 exit /b %errorlevel%
target\release\shop_store.exe
