# Build the custom Amber Studio single-file installer (DeskDock-Studio-Setup.exe)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$cargoBin = Join-Path $env:USERPROFILE '.cargo\bin'
if (Test-Path $cargoBin) {
  $env:PATH = "$cargoBin;$env:PATH"
}

$nsisPayload = Join-Path $root 'desktop\src-tauri\target\release\bundle\nsis\DeskDock Studio_0.2.0_x64-setup.exe'
if (-not (Test-Path $nsisPayload)) {
  throw "Missing NSIS payload at $nsisPayload. Run desktop\build_desktop.ps1 first."
}

New-Item -ItemType Directory -Force -Path "$PSScriptRoot\src-tauri\icons", "$PSScriptRoot\src-tauri\payload" | Out-Null
Copy-Item -Force "$root\desktop\src-tauri\icons\icon.ico" "$PSScriptRoot\src-tauri\icons\icon.ico"
Copy-Item -Force "$root\desktop\src-tauri\icons\icon.png" "$PSScriptRoot\src-tauri\icons\icon.png"
Copy-Item -Force "$root\desktop\splash\logo.png" "$PSScriptRoot\ui\logo.png"
Copy-Item -Force "$root\app\node_modules\animejs\dist\bundles\anime.umd.min.js" "$PSScriptRoot\ui\anime.umd.min.js"
Copy-Item -Force $nsisPayload "$PSScriptRoot\src-tauri\payload\deskdock-payload.exe"

Write-Host "Building custom Amber Studio installer..."
Set-Location "$PSScriptRoot\src-tauri"
cargo build --release
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$builtExe = "$PSScriptRoot\src-tauri\target\release\deskdock-installer.exe"
$outExe = "$root\dist\DeskDock-Studio-Setup.exe"
Copy-Item -Force $builtExe $outExe
Write-Host "Done! Custom installer written to $outExe"
