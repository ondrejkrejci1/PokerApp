@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "fx=%SystemRoot%\Microsoft.NET\Framework\v4.0.30319"
if not exist "%fx%\csc.exe" set "fx=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319"
set "w=%fx%\WPF"
set "xaml=%fx%\System.Xaml.dll"
if not exist "%xaml%" set "xaml=%w%\System.Xaml.dll"
"%fx%\csc.exe" /nologo /target:winexe /codepage:65001 /out:PokerApp.exe /r:"%w%\PresentationFramework.dll" /r:"%w%\PresentationCore.dll" /r:"%w%\WindowsBase.dll" /r:"%xaml%" /r:System.Web.Extensions.dll ^
 /resource:table.html,table.html ^
 /resource:video\index.html,video/index.html ^
 /resource:video\app.js,video/app.js ^
 /resource:video\chips.js,video/chips.js ^
 /resource:video\style.css,video/style.css ^
 /resource:live\desk.html,live/desk.html ^
 /resource:live\mount.html,live/mount.html ^
 /resource:live\phone.html,live/phone.html ^
 /resource:live\desk.css,live/desk.css ^
 /resource:live\desk.js,live/desk.js ^
 /resource:live\tracker.js,live/tracker.js ^
 /resource:live\rtc.js,live/rtc.js ^
 /resource:live\qr.js,live/qr.js ^
 PokerApp.cs Table.cs Camera.cs
if errorlevel 1 (
 echo Zavrete pripadne spustenou PokerApp a overte instalaci .NET Framework 4.8.
 if /i not "%~1"=="--build-only" pause
 exit /b 1
)
if /i "%~1"=="--build-only" exit /b 0
start "" PokerApp.exe
