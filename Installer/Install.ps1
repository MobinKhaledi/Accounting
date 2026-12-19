$ErrorActionPreference = "Stop"

$Source = Split-Path $PSScriptRoot -Parent
$AppSource = Join-Path $Source "App"
$IconSource = Join-Path $AppSource "icon\icon.ico"

$Root = Join-Path $env:ProgramData "Accounting"
$AppTarget = Join-Path $Root "App"
$DatabaseTarget = Join-Path $Root "Database"
$IconTarget = Join-Path $Root "App\icons"

# Create folders
New-Item -ItemType Directory -Force -Path $AppTarget | Out-Null
New-Item -ItemType Directory -Force -Path $DatabaseTarget | Out-Null
New-Item -ItemType Directory -Force -Path $IconTarget | Out-Null

# Copy application
Copy-Item "$AppSource\*" $AppTarget -Recurse -Force
Copy-Item $IconSource $IconTarget -Force

# Create desktop shortcut
$Desktop = [Environment]::GetFolderPath("Desktop")
$ShortcutPath = Join-Path $Desktop "Accounting.lnk"

$Shell = New-Object -ComObject WScript.Shell
$Shortcut = $Shell.CreateShortcut($ShortcutPath)

$Shortcut.TargetPath = Join-Path $AppTarget "index.html"
$Shortcut.IconLocation = Join-Path $IconTarget "icon.ico"
$Shortcut.WorkingDirectory = $AppTarget
$Shortcut.Save()

Write-Host "Accounting installed successfully!"
Write-Host "Application: $AppTarget"
Write-Host "Database: $DatabaseTarget"

Read-Host "Press Enter to close"