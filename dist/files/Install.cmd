@echo off
setlocal
rem Installs Play next for this Windows user (no admin needed) and adds Desktop + Start menu shortcuts.
set "DEST=%LOCALAPPDATA%\Programs\Play next"
echo Installing Play next to "%DEST%" ...
if not exist "%DEST%" mkdir "%DEST%"
copy /y "%~dp0PlayNext.exe" "%DEST%\PlayNext.exe" >nul
if errorlevel 1 (
  echo Could not copy the app. If Play next is open, close it and run this again.
  pause
  exit /b 1
)
powershell -NoProfile -Command "$s = New-Object -ComObject WScript.Shell; foreach ($d in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) { $l = $s.CreateShortcut((Join-Path $d 'Play next.lnk')); $l.TargetPath = Join-Path $env:DEST 'PlayNext.exe'; $l.WorkingDirectory = $env:DEST; $l.IconLocation = (Join-Path $env:DEST 'PlayNext.exe') + ',0'; $l.Description = 'Play next: decide what to play tonight'; $l.Save() }"
echo Done. Play next is on your Desktop and in the Start menu.
start "" "%DEST%\PlayNext.exe"
