@echo off
chcp 65001 >nul
title PokeIdle Hub
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js nao encontrado. Instale a versao LTS em https://nodejs.org e abra este arquivo de novo.
  echo.
  pause
  exit /b 1
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo.
  echo   Primeira vez: instalando o hub. Leva de 1 a 3 minutos, depende da internet.
  echo.
  call npm install --no-audit --no-fund
)
if not exist "node_modules\electron-updater" (
  echo.
  echo   Atualizando os componentes do hub...
  call npm install --no-audit --no-fund
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo   Baixando o Electron...
  node node_modules\electron\install.js
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo.
  echo   Nao consegui baixar o Electron. Confira a internet ou o antivirus e abra este arquivo de novo.
  pause
  exit /b 1
)
start "" "node_modules\electron\dist\electron.exe" .
exit /b 0
