@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js 22 or later is required.
 pause
 exit /b 1
)
echo Open http://127.0.0.1:8080/family/index.html in your browser.
call npm run dev
pause
