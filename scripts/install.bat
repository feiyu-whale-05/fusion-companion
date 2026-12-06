@echo off
REM Fusion Companion 一键安装（Windows cmd 入口）。
REM 实际逻辑在 install.ps1；本脚本只负责启动 PowerShell 并绕过进程级执行策略。
setlocal
set "SCRIPT_DIR=%~dp0"

where pwsh >nul 2>nul
if %ERRORLEVEL%==0 (
  pwsh -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%install.ps1"
  goto :end
)

where powershell >nul 2>nul
if %ERRORLEVEL%==0 (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%install.ps1"
  goto :end
)

echo [失败] 未找到 PowerShell / pwsh，请先安装 Windows PowerShell 5.1 或 PowerShell 7。
pause
exit /b 1

:end
set "RC=%ERRORLEVEL%"
echo.
echo [Fusion] 安装脚本退出码 %RC%
pause
exit /b %RC%
