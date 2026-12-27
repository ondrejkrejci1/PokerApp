@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "fx=%SystemRoot%\Microsoft.NET\Framework\v4.0.30319"
if not exist "%fx%\csc.exe" set "fx=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319"
set "w=%fx%\WPF"
set "xaml=%fx%\System.Xaml.dll"
if not exist "%xaml%" set "xaml=%w%\System.Xaml.dll"
"%fx%\csc.exe" /nologo /target:winexe /out:PokerApp.exe /r:"%w%\PresentationFramework.dll" /r:"%w%\PresentationCore.dll" /r:"%w%\WindowsBase.dll" /r:"%xaml%" /r:System.Web.Extensions.dll /resource:table.html,table.html PokerApp.cs Table.cs
if errorlevel 1 (
 echo Zavrete pripadne spustenou PokerApp a overte instalaci .NET Framework 4.8.
 pause
 exit /b 1
)
start "" PokerApp.exe
