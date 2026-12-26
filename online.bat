@echo off
cd /d "%~dp0"
echo Giu cua so chay.bat dang mo. Doi link dang https://....trycloudflare.com hien ra ben duoi.
echo.
call npx --yes cloudflared@0.9.0 tunnel --url http://localhost:3000
pause
