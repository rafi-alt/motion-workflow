@echo off
cd /d "%~dp0"
python install.py --stop
timeout /t 3 >nul
