@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Cititorul de grile
where node >nul 2>nul || (echo Lipseste Node.js. Instaleaza-l de pe https://nodejs.org si porneste din nou. & pause & exit /b 1)
node --env-file=.env.local scripts\cititor.ts
pause
