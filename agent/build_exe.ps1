# Build DeskDock PC Agent Windows executable (PyInstaller)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host "1/2 Building frontend bundle (app/dist)..."
npm --prefix app run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "2/2 Packaging DeskDockAgent.exe via PyInstaller..."
& "$root\.venv\Scripts\pyinstaller.exe" `
  "$root\agent\entry.py" `
  --noconfirm `
  --onefile `
  --noconsole `
  --name DeskDockAgent `
  --icon "$root\agent\deskdock.ico" `
  --paths "$root" `
  --add-data "$root\app\dist;app_dist" `
  --add-data "$root\agent\deskdock_icon.png;agent" `
  --exclude-module tkinter `
  --exclude-module unittest `
  --exclude-module pydoc `
  --exclude-module xmlrpc `
  --exclude-module sqlite3 `
  --exclude-module lib2to3 `
  --hidden-import pynvml `
  --hidden-import zeroconf `
  --hidden-import pystray._win32 `
  --hidden-import uvicorn.logging `
  --hidden-import uvicorn.loops.auto `
  --hidden-import uvicorn.protocols.http.auto `
  --hidden-import uvicorn.protocols.websockets.auto `
  --hidden-import uvicorn.lifespan.on `
  --hidden-import pycaw `
  --hidden-import comtypes `
  --hidden-import winrt.windows.media.control `
  --hidden-import winrt.windows.storage.streams `
  --hidden-import winrt.windows.foundation

Write-Host "Done: $root\dist\DeskDockAgent.exe"
