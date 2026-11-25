@echo off
title STEINS;GATE UKR - Unpack to Excel [scr/]
cd /d "%~dp0"

if not exist "scr\Chapter_00_Prologue.xlsx" goto :run_export

echo ========================================================================
echo [WARNING] The scr/ folder already contains Excel workbooks!
echo Re-exporting will overwrite all tables in scr/ with the baseline version.
echo ========================================================================
set /p CONFIRM="Do you want to overwrite scr/? [Y/N]: "
if /i not "%CONFIRM%"=="Y" goto :cancelled

:run_export
echo.
echo Exporting Excel translation workbooks into scr/...
node "tools\export_to_scr.js" "D:\Steam\steamapps\common\STEINS;GATE"
if %errorlevel% neq 0 goto :error
goto :end

:cancelled
echo Operation cancelled by user.
pause
exit /b 0

:error
echo.
echo [ERROR] An error occurred during export!
pause
exit /b 1

:end
pause
