# Build DeskDock Android debug APK via Capacitor + Gradle
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

Write-Host "1/3 Building web assets (app/dist)..."
npm --prefix "$root\app" run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "2/3 Syncing Capacitor Android project..."
Set-Location "$root\app"
& "$root\app\node_modules\.bin\cap.cmd" sync android
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "3/3 Building debug APK via Gradle..."
Set-Location "$root\android"
.\gradlew.bat assembleDebug
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$rawApk = "$root\android\app\build\outputs\apk\debug\app-debug.apk"
$apkOut = "$root\android\app\build\outputs\apk\debug\DeskDock.apk"
Move-Item -Force $rawApk $apkOut
New-Item -ItemType Directory -Force -Path "$root\dist" | Out-Null
Copy-Item -Force $apkOut "$root\dist\DeskDock.apk"

Write-Host "Done: $apkOut (and $root\dist\DeskDock.apk)"
