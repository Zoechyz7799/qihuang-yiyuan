@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
    py -3 start_local.py
    if not errorlevel 1 exit /b 0
)
where python >nul 2>nul
if errorlevel 1 (
    echo Install Python 3, then run this file again.
    pause
    exit /b 1
)
python start_local.py
if errorlevel 1 pause
