@echo off
setlocal
title Northstar - Start Frontend

cd /d "%~dp0"

if not exist "frontend\package.json" (
    echo ERROR: Could not find the frontend folder.
    echo Keep this file in the main BankingAssistant folder.
    pause
    exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
    echo ERROR: Node.js and npm were not found.
    echo Install Node.js LTS from https://nodejs.org/ and try again.
    pause
    exit /b 1
)

cd /d "%~dp0frontend"

if not exist "node_modules" (
    echo Installing frontend packages...
    call npm install
    if errorlevel 1 (
        echo ERROR: Package installation failed.
        pause
        exit /b 1
    )
)

echo Starting Northstar frontend on port 5175...
echo Keep this window open while using the frontend.
echo Open http://127.0.0.1:5175 in your browser.
echo.
call npm run dev -- --host 127.0.0.1 --port 5175

echo.
echo Frontend process stopped.
pause
