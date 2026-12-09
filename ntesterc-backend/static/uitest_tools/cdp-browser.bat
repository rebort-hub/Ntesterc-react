@echo off
setlocal
echo ========================================
echo   Ntesterc- Chrome CDP (remote browser)
echo ========================================
echo.

set PORT=9222
if not "%~1"=="" set PORT=%~1
set "PROFILE=%TEMP%\case-chrome-debug"

set "CHROME="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined CHROME if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined CHROME if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"

if not defined CHROME (
  echo [ERROR] Chrome not found. Please install Google Chrome.
  pause
  exit /b 1
)

echo [INFO] Chrome: %CHROME%
echo [INFO] Debug port: %PORT%
echo [INFO] User data dir: %PROFILE%

REM Allow inbound (needs admin; ignore failure)
netsh advfirewall firewall add rule name="case-chrome-cdp-%PORT%" dir=in action=allow protocol=TCP localport=%PORT% >nul 2>&1

echo.
echo On the server: Node Management - Remote Browser
echo    URL : http://YOUR_PUBLIC_IP:%PORT%    Type: Chrome CDP(http)
echo    Verify from server: curl http://YOUR_PUBLIC_IP:%PORT%/json/version
echo On the step: driver = Playwright, remote = this URL
echo.
echo Starting Chrome... (keep this window open; closing it stops the debug browser)
echo.
"%CHROME%" --remote-debugging-port=%PORT% --remote-allow-origins=* --user-data-dir="%PROFILE%"

endlocal
