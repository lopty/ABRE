@echo off
title ABRE Dashboard - Simple Installer
echo.
echo ================================================
echo    ABRE Dashboard - Simple Installer
echo ================================================
echo.
echo This installer creates a desktop shortcut that will
echo open ABRE Dashboard in your default browser.
echo.

REM Create desktop shortcut using simple URL method
set "SHORTCUT_PATH=%USERPROFILE%\Desktop\ABRE Dashboard.url"

echo Creating desktop shortcut...
(
echo [InternetShortcut]
echo URL=https://albaselrealestate.ae/dashboard
echo IconFile=https://albaselrealestate.ae/favicon.ico
echo IconIndex=0
) > "%SHORTCUT_PATH%"

if exist "%SHORTCUT_PATH%" (
    echo.
    echo ================================================
    echo   ABRE Dashboard shortcut created!
    echo ================================================
    echo.
    echo A shortcut has been created on your Desktop.
    echo Double-click "ABRE Dashboard" to open the app.
    echo.
    echo The app will open in your default browser.
    echo.
) else (
    echo.
    echo ERROR: Could not create shortcut.
    echo Please check permissions and try again.
    echo.
)

echo Press any key to finish...
pause >nul

REM Ask to launch now
echo.
echo Would you like to open ABRE Dashboard now? (Y/N)
set /p choice=
if /i "%choice%"=="Y" (
    echo Opening ABRE Dashboard...
    start https://albaselrealestate.ae/dashboard
)

exit /b 0