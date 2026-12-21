@echo off
setlocal
cd /d "%~dp0"
if exist ".runtime\node.exe" set "PATH=%CD%\.runtime;%PATH%"
if not exist node_modules\playwright\cli.js (
  call npm ci
  if errorlevel 1 exit /b 1
  call npx playwright install chromium --only-shell
  if errorlevel 1 exit /b 1
)
node src/server.mjs
if errorlevel 1 pause
