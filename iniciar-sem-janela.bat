@echo off
chcp 65001 >nul
title PokeIdle Hub (modo leve, sem janela)
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo   Node.js nao encontrado. Instale a versao LTS em https://nodejs.org.
  pause
  exit /b 1
)
if not exist "node_modules\ws" call npm install --no-audit --no-fund
set HUB_RELIGADO=0
:ligar
node src\main.js
if %errorlevel%==75 (
  echo   Religando o hub em 3 segundos...
  set HUB_RELIGADO=1
  timeout /t 3 /nobreak >nul
  goto ligar
)
echo.
echo   Hub encerrado. Pode fechar esta janela.
pause
