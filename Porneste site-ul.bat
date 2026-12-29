@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Grile Iasi
where node >nul 2>nul || (echo Lipseste Node.js. Instaleaza-l de pe https://nodejs.org si porneste din nou. & pause & exit /b 1)
if not exist node_modules call npm ci
node scripts\start.ts %*
pause
