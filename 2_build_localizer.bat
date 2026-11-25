@echo off
title STEINS;GATE UKR - Build Localizer
cd /d "%~dp0"

echo ========================================================================
echo       STEINS;GATE UKR - Localizer Build from Excel [scr/]
echo ========================================================================
echo.

node "tools\build_localizer.js"
if %errorlevel% neq 0 goto :error

echo.
echo ========================================================================
echo Build successful! Package created at:
echo   %~dp0dist\STEINS_GATE_UKR
echo.
echo Copy folders "languagebarrier" and "USRDIR" from dist\STEINS_GATE_UKR
echo directly into your STEINS;GATE game folder.
echo ========================================================================
goto :end

:error
echo.
echo [ERROR] An error occurred while building the localization package!
pause
exit /b 1

:end
pause
