@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 24 LTS first: https://nodejs.org/
 pause
 exit /b 1
)
if not exist node_modules (
 call npm ci
 if errorlevel 1 exit /b 1
)
call npm run setup
if errorlevel 1 exit /b 1
echo Open http://localhost:5173 in your browser.
call npm run dev -- --port 5173 --strictPort
pause
