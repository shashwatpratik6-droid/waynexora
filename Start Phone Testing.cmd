@echo off
title Waynexora - Local Wi-Fi Phone Testing (Fictional Data Only)
cd /d "%~dp0"
echo Starting isolated Waynexora phone preview...
echo Your real waynexora.db will NOT be opened or modified.
echo.
if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" phone_preview.py
) else (
    python phone_preview.py
)
pause
