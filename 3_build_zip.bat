@echo off
title STEINS;GATE UKR - Build Localizer + ZIP
cd /d "%~dp0"

echo ========================================================================
echo     STEINS;GATE UKR - Localizer Build + Release ZIP Archive
echo ========================================================================
echo.

node "tools\build_localizer.js" --zip
if %errorlevel% neq 0 goto :error

echo.
echo ========================================================================
echo Build complete!
echo 1. Folder for manual installation: %~dp0dist\STEINS_GATE_UKR
echo 2. Ready-to-share ZIP archive:    %~dp0dist\STEINS_GATE_UKR.zip
echo ========================================================================
goto :end

:error
echo.
echo [ERROR] An error occurred while building the localization package!
pause
exit /b 1

:end
pause
