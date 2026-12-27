@echo off
setlocal
rem Optional first argument: an explicit installation directory.
set "target=%LOCALAPPDATA%\Programs\PokerApp"
if not "%~1"=="" set "target=%~f1"
for %%D in ("%target%") do set "target=%%~fD"
for %%D in ("%~dp0PokerApp") do set "src=%%~fD"
for %%F in (PokerApp.cs Table.cs table.html Spustit.cmd PokerApp.csproj) do if not exist "%src%\%%F" goto error
if /I "%src%"=="%target%" goto launch
if not exist "%target%\" mkdir "%target%" || goto error
if exist "%target%\PokerApp.cs" goto backup
if exist "%target%\Table.cs" goto backup
if exist "%target%\table.html" goto backup
if exist "%target%\Spustit.cmd" goto backup
if exist "%target%\PokerApp.csproj" goto backup
if exist "%target%\PokerApp.exe" goto backup
goto install
:backup
echo Close PokerApp before updating.
set "backup=%target%\Zaloha-%RANDOM%-%RANDOM%"
mkdir "%backup%" || goto error
for %%F in (PokerApp.cs Table.cs table.html Spustit.cmd PokerApp.csproj PokerApp.exe) do (
 if exist "%target%\%%F" (
  copy /y "%target%\%%F" "%backup%\" >nul || goto error
 )
)
echo Previous files backed up to "%backup%".
:install
for %%F in (PokerApp.cs Table.cs table.html Spustit.cmd PokerApp.csproj) do (
 copy /y "%src%\%%F" "%target%\" >nul || goto error
)
:launch
call "%target%\Spustit.cmd"
exit /b %errorlevel%
:error
echo Installation failed. Verify the source archive, destination and write permissions.
echo If an update was interrupted, recover files from the printed backup folder.
pause
exit /b 1
