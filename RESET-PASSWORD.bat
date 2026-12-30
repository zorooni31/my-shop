@echo off
cd /d "%~dp0"
node --disable-warning=ExperimentalWarning reset-password.js --clear
pause
