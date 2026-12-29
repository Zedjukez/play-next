@echo off
setlocal
rem Removes the Play next app and its shortcuts. Your game list is kept unless you choose to delete it.
taskkill /im PlayNext.exe /f >nul 2>&1
powershell -NoProfile -Command "Remove-Item -LiteralPath (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Play next.lnk'), (Join-Path ([Environment]::GetFolderPath('Programs')) 'Play next.lnk') -ErrorAction SilentlyContinue"
rmdir /s /q "%LOCALAPPDATA%\Programs\Play next" >nul 2>&1
echo Play next is removed.
choice /m "Also delete your game list and settings (%LOCALAPPDATA%\PlayNext)"
if errorlevel 2 goto done
rmdir /s /q "%LOCALAPPDATA%\PlayNext"
echo Your game list and settings are deleted.
:done
pause
