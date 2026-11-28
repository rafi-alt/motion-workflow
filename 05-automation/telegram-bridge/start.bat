@echo off
cd /d "%~dp0"
start "" pythonw "%~dp0bridge.py"
echo Bridge started in the background. Its log is bridge.log in this folder.
timeout /t 3 >nul
