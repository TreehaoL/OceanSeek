@echo off
setlocal
cd /d "%~dp0"
set "RUNTIME=node.exe"
if exist "%~dp0node.exe" set "RUNTIME=%~dp0node.exe"
"%RUNTIME%" -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 24+ or place node.exe next to this file.
  pause
  exit /b 1
)
"%RUNTIME%" server.mjs --lan --open
if errorlevel 1 pause
