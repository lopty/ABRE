@echo off
title ABRE Dashboard Installer
echo.
echo ================================================
echo    ABRE Dashboard Installer v2.0
echo ================================================
echo.

REM Check for Chrome installation
set "CHROME_PATH="
echo Searching for Google Chrome...

if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    set "CHROME_PATH=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
    echo Found Chrome in Program Files
) else if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
    set "CHROME_PATH=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
    echo Found Chrome in Program Files ^(x86^)
) else if exist "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" (
    set "CHROME_PATH=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
    echo Found Chrome in LocalAppData
) else (
    echo.
    echo ERROR: Google Chrome not found!
    echo.
    echo Please install Google Chrome first from:
    echo https://chrome.google.com/chrome/
    echo.
    echo After installing Chrome, run this installer again.
    echo.
    pause
    exit /b 1
)

echo Chrome location: %CHROME_PATH%
echo.
echo Installing ABRE Dashboard...

REM Create application directory
set "TEAMIT_DIR=%USERPROFILE%\AppData\Local\TeamIT"
if not exist "%TEAMIT_DIR%" (
    mkdir "%TEAMIT_DIR%"
    echo Created application directory
)

REM Create desktop shortcut using VBScript (more reliable than PowerShell)
echo Creating desktop shortcut...
set "DESKTOP_SHORTCUT=%USERPROFILE%\Desktop\ABRE Dashboard.lnk"
set "VBSCRIPT=%TEAMIT_DIR%\create_shortcut.vbs"

(
echo Set WshShell = CreateObject^("WScript.Shell"^)
echo Set Shortcut = WshShell.CreateShortcut^("%DESKTOP_SHORTCUT%"^)
echo Shortcut.TargetPath = "%CHROME_PATH%"
echo Shortcut.Arguments = "--app=https://albaselrealestate.ae/dashboard --window-size=1200,800 --user-data-dir=""%TEAMIT_DIR%"""
echo Shortcut.WindowStyle = 1
echo Shortcut.Save
) > "%VBSCRIPT%"

cscript //nologo "%VBSCRIPT%"
if %ERRORLEVEL% EQU 0 (
    echo Desktop shortcut created successfully
) else (
    echo Warning: Could not create desktop shortcut
)

REM Create Start Menu shortcut
echo Creating Start Menu shortcut...
set "STARTMENU_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs\ABRE"
set "STARTMENU_SHORTCUT=%STARTMENU_DIR%\ABRE Dashboard.lnk"

if not exist "%STARTMENU_DIR%" mkdir "%STARTMENU_DIR%"

(
echo Set WshShell = CreateObject^("WScript.Shell"^)
echo Set Shortcut = WshShell.CreateShortcut^("%STARTMENU_SHORTCUT%"^)
echo Shortcut.TargetPath = "%CHROME_PATH%"
echo Shortcut.Arguments = "--app=https://albaselrealestate.ae/dashboard --window-size=1200,800 --user-data-dir=""%TEAMIT_DIR%"""
echo Shortcut.WindowStyle = 1
echo Shortcut.Save
) > "%VBSCRIPT%"

cscript //nologo "%VBSCRIPT%"
if %ERRORLEVEL% EQU 0 (
    echo Start Menu shortcut created successfully
) else (
    echo Warning: Could not create Start Menu shortcut
)

REM Clean up temporary VBScript
del "%VBSCRIPT%"

REM Create uninstaller
echo Creating uninstaller...
set "UNINSTALLER=%TEAMIT_DIR%\uninstall.bat"
(
echo @echo off
echo title ABRE Dashboard Uninstaller
echo echo Removing ABRE Dashboard...
echo if exist "%DESKTOP_SHORTCUT%" del "%DESKTOP_SHORTCUT%"
echo if exist "%STARTMENU_DIR%" rmdir /s /q "%STARTMENU_DIR%"
echo if exist "%TEAMIT_DIR%" rmdir /s /q "%TEAMIT_DIR%"
echo echo ABRE Dashboard has been uninstalled.
echo pause
) > "%UNINSTALLER%"

echo.
echo ================================================
echo   ABRE Dashboard installed successfully!
echo ================================================
echo.
echo Installation complete! You can now:
echo.
echo  * Double-click the shortcut on your Desktop
echo  * Find it in Start Menu under Programs ^> ABRE
echo  * Launch directly: "%DESKTOP_SHORTCUT%"
echo.
echo To uninstall: Run "%UNINSTALLER%"
echo.
echo Press any key to finish...
pause >nul

REM Test the shortcut
echo.
echo Would you like to launch ABRE Dashboard now? ^(Y/N^)
set /p choice=
if /i "%choice%"=="Y" (
    echo Launching ABRE Dashboard...
    start "" "%DESKTOP_SHORTCUT%"
)

exit /b 0