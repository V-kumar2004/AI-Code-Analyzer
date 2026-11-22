@echo off
title AI Code Analyzer & Learning Assistant Launcher
echo ================================================================
echo       AI Code Analyzer & Learning Assistant - Server Launcher
echo ================================================================
echo.
echo [1/2] Starting Backend API on http://0.0.0.0:8000 ...
start "Backend API (FastAPI)" cmd /k "cd /d "%~dp0" && .venv\Scripts\uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload"

echo [2/2] Starting Frontend Server on http://0.0.0.0:3000 ...
start "Frontend Server (HTTP)" cmd /k "cd /d "%~dp0" && .venv\Scripts\python -m http.server 3000 --bind 0.0.0.0 --directory frontend"

echo.
echo ================================================================
echo   SERVERS ARE NOW ACTIVE!
echo.
echo   * On this computer:  http://localhost:3000
echo   * On your mobile:    http://10.89.211.108:3000
echo.
echo   (Make sure your phone is connected to the same Wi-Fi)
echo ================================================================
echo.
echo You can minimize this window. Press any key to exit launcher.
pause >nul

