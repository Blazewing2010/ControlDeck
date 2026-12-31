@echo off
setlocal DisableDelayedExpansion
title Control Deck
set "DECK=%~dp0"
set "NODE=%~dp0app\node.exe"
set "MODE=%~1"
if not exist "%DECK%app\server\main.js" (
  echo Please extract the whole zip first: right-click it and choose Extract All.
  pause
  exit /b 1
)
if exist "%NODE%" goto start
echo Setting up Control Deck. This happens once and takes a minute.
echo Fetching Node.js, the free engine it runs on, from nodejs.org...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; try { [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $t=$env:NODE+'.part'; (New-Object Net.WebClient).DownloadFile('https://nodejs.org/dist/v24.24.0/win-x64/node.exe',$t); $s=[IO.File]::OpenRead($t); $h=[BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($s)).Replace('-','').ToLower(); $s.Close(); if ($h -ne '48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e') { Remove-Item -LiteralPath $t; throw 'The download did not match the official file.' }; [IO.File]::Move($t,$env:NODE) } catch { Write-Host $_.Exception.Message; exit 1 }"
if errorlevel 1 (
  echo.
  echo The download did not work. Check the internet connection and try again.
  pause
  exit /b 1
)
:start
powershell -NoProfile -ExecutionPolicy Bypass -Command "$q=[char]34; $a=$q+$env:DECK+'app\server\main.js'+$q; if ($env:MODE -eq '--background') { $a+=' --background' }; Start-Process -FilePath $env:NODE -ArgumentList $a -WorkingDirectory ($env:DECK+'app') -WindowStyle Hidden"
if errorlevel 1 pause
