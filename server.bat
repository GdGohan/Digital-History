@echo off
title Servidor HTTP Local
cd /d "%~dp0"
python -m http.server 8000
pause