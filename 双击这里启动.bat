@echo off
chcp 65001 >nul
title 气脉陪练 - 本地启动器
cd /d "%~dp0"
echo.
echo   正在启动"气脉陪练"，请稍候...
echo   浏览器会自动打开。如果没打开，请手动访问屏幕上显示的地址。
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -Port 8765
if errorlevel 1 (
  echo.
  echo   启动遇到问题。请截图此窗口发给技术支持。
  pause
)
