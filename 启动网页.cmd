@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul || (echo Node.js is needed to start this local preview. & pause & exit /b 1)
node.exe "tools\serve-local.mjs" --open
if errorlevel 1 pause
