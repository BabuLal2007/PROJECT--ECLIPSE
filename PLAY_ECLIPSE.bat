@echo off
title PROJECT: ECLIPSE
cd /d "%~dp0"
echo ======================================================
echo   PROJECT: ECLIPSE -- LOCAL GAME LAUNCHER
echo ======================================================
echo.
echo Starting local server on http://127.0.0.1:8080/ ...
echo Close this window to stop the server.
echo.
start "" "http://127.0.0.1:8080/"
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\serve.ps1" -Port 8080 -Root "%~dp0."
