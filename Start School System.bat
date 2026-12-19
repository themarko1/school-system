@echo off
setlocal
title School Management System
cd /d "%~dp0"
set "NODEVER=v22.12.0"
set "PORTABLE=%~dp0.local\node-%NODEVER%-win-x64"
if exist "%PORTABLE%\node.exe" set "PATH=%PORTABLE%;%PATH%"

where node >nul 2>nul
if errorlevel 1 goto getnode
node -e "process.exit(+process.versions.node.split('.')[0]>=20?0:1)"
if errorlevel 1 goto getnode
goto haveNode

:getnode
echo Node.js 20+ not found. Downloading a private copy into this folder (about 30 MB)...
if not exist ".local" mkdir ".local"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; Invoke-WebRequest 'https://nodejs.org/dist/%NODEVER%/node-%NODEVER%-win-x64.zip' -OutFile '.local\node.zip'; Expand-Archive '.local\node.zip' '.local' -Force; Remove-Item '.local\node.zip'"
if not exist "%PORTABLE%\node.exe" (
  echo Could not download Node.js. Check the internet connection and try again.
  pause
  exit /b 1
)
set "PATH=%PORTABLE%;%PATH%"

:haveNode
if not exist "node_modules\next\package.json" (
  echo Installing packages ^(first run only, a few minutes^)...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo Package install failed. Check the internet connection and try again.
    pause
    exit /b 1
  )
)
node scripts\run-local.mjs %*
if errorlevel 1 pause
