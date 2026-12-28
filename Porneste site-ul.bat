@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Grile Medicina Iasi
where node >nul 2>nul || (echo Lipseste Node.js. Instaleaza-l de pe https://nodejs.org & pause & exit /b 1)
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
node server.js
pause
