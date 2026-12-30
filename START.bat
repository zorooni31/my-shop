@echo off
title My Shop
cd /d "%~dp0"
if not exist server.js goto nofiles
where node >nul 2>nul
if errorlevel 1 goto nonode
node -e "const v=process.versions.node.split('.').map(Number);process.exit(v[0]>22||(v[0]===22&&v[1]>=13)?0:1)"
if errorlevel 1 goto oldnode
set LOCAL_SETUP=1
echo Starting the store. Keep this window open.
echo Dashboard: http://localhost:3000/admin
echo.
start "" /b cmd /c "ping -n 4 127.0.0.1 >nul & start http://localhost:3000/"
node --disable-warning=ExperimentalWarning server.js
echo.
echo The store has stopped.
pause
exit /b
:nonode
echo Node.js is not installed. The download page will open now.
echo Install the LTS version, then double-click START again.
start https://nodejs.org/en/download
pause
exit /b
:oldnode
echo Your Node.js is too old. The download page will open now.
echo Install the LTS version, then double-click START again.
start https://nodejs.org/en/download
pause
exit /b
:nofiles
echo Extract the whole ZIP first, then run START from the store folder.
pause
