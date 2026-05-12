@echo off
title ABRE Dashboard Installer - Debug Mode
echo.
echo ================================================
echo  ABRE Dashboard Installer - DEBUG MODE
echo ================================================
echo.
echo This installer will NOT close automatically.
echo You will see exactly what happens at each step.
echo.
pause

echo Step 1: Checking system information...
echo Windows Version: %OS%
echo User Profile: %USERPROFILE%
echo Current Directory: %CD%
echo.
pause

echo Step 2: Testing basic file operations...
set "TEST_DIR=%USERPROFILE%\Desktop\TeamIT_Test"
mkdir "%TEST_DIR%" >nul 2>&1
if exist "%TEST_DIR%" (
    echo SUCCESS: Can create directories
    rmdir "%TEST_DIR%" >nul 2>&1
) else (
    echo ERROR: Cannot create directories - permission issue
    echo You may need to run as Administrator
)
echo.
pause

echo Step 3: Checking for browsers...
set "CHROME_FOUND=NO"
set "EDGE_FOUND=NO"

if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    set "CHROME_FOUND=YES"
    set "CHROME_PATH=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
    echo Found Chrome: %CHROME_PATH%
)

if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
    set "CHROME_FOUND=YES" 
    set "CHROME_PATH=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
    echo Found Chrome: %CHROME_PATH%
)

if exist "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" (
    set "CHROME_FOUND=YES"
    set "CHROME_PATH=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
    echo Found Chrome: %CHROME_PATH%
)

if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
    set "EDGE_FOUND=YES"
    set "EDGE_PATH=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
    echo Found Edge: %EDGE_PATH%
)

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
    set "EDGE_FOUND=YES"
    set "EDGE_PATH=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
    echo Found Edge: %EDGE_PATH%
)

echo Chrome Found: %CHROME_FOUND%
echo Edge Found: %EDGE_FOUND%
echo.
pause

if "%CHROME_FOUND%"=="NO" if "%EDGE_FOUND%"=="NO" (
    echo ERROR: Neither Chrome nor Edge found!
    echo.
    echo Please install one of these browsers:
    echo - Google Chrome: https://chrome.google.com/
    echo - Microsoft Edge: https://microsoft.com/edge/
    echo.
    echo After installing a browser, run this installer again.
    goto END
)

echo Step 4: Creating simple desktop shortcut...
set "SHORTCUT_PATH=%USERPROFILE%\Desktop\ABRE Dashboard.url"

echo [InternetShortcut] > "%SHORTCUT_PATH%"
echo URL=https://albaselrealestate.ae/dashboard >> "%SHORTCUT_PATH%"

if exist "%SHORTCUT_PATH%" (
    echo SUCCESS: Desktop shortcut created!
    echo Location: %SHORTCUT_PATH%
) else (
    echo ERROR: Could not create desktop shortcut
    echo This might be a permission issue
)
echo.
pause

echo Step 5: Testing shortcut...
if exist "%SHORTCUT_PATH%" (
    echo Shortcut exists and can be launched
    echo Would you like to test it now? (Y/N)
    set /p test_choice=
    if /i "%test_choice%"=="Y" (
        echo Opening ABRE Dashboard...
        start "%SHORTCUT_PATH%"
    )
) else (
    echo Shortcut was not created successfully
)
echo.

:END
echo ================================================
echo               INSTALLATION COMPLETE
echo ================================================
echo.
echo Summary:
echo - Chrome Available: %CHROME_FOUND%
echo - Edge Available: %EDGE_FOUND%
if exist "%SHORTCUT_PATH%" (
    echo - Desktop Shortcut: CREATED
) else (
    echo - Desktop Shortcut: FAILED
)
echo.
echo If you see any errors above, please:
echo 1. Right-click this file and "Run as administrator"  
echo 2. Make sure you have Chrome or Edge installed
echo 3. Check your antivirus isn't blocking file creation
echo.
echo Press any key to close this window...
pause >nul