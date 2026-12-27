# Build DeskDock Studio native desktop installer (Tauri v2 + Rust)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$cargoBin = Join-Path $env:USERPROFILE '.cargo\bin'
if (Test-Path $cargoBin) {
  $env:PATH = "$cargoBin;$env:PATH"
}

Write-Host "1/3 Building DeskDock frontend + sidecar agent..."
Set-Location $root
& powershell -ExecutionPolicy Bypass -File "$root\agent\build_exe.ps1"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "2/3 Copying agent sidecar for Tauri externalBin..."
$binDir = "$PSScriptRoot\src-tauri\binaries"
New-Item -ItemType Directory -Force -Path $binDir | Out-Null
Copy-Item -Force "$root\dist\DeskDockAgent.exe" "$binDir\deskdock-agent-x86_64-pc-windows-msvc.exe"

Write-Host "3/3 Building Tauri v2 desktop app & installer..."
Set-Location $PSScriptRoot
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "4/4 Wrapping custom Amber Studio installer..."
& powershell -ExecutionPolicy Bypass -File "$root\installer\build_installer.ps1"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Done! Check $root\dist\DeskDock-Studio-Setup.exe"
