# Lets the Wallpaper New Tab list your Aside chats and start them, on Windows. Run once,
# after loading the new-tab folder in aside://extensions:
#
#   powershell -ExecutionPolicy Bypass -File native-host\install.ps1
#
# It finds Aside's folder, its .exe and the extension's ID by itself. If it can't, give
# them: -ExtensionId <id> -Browser <path to Aside's .exe>
# Needs Python 3 (https://www.python.org, or: winget install Python.Python.3.12).
param(
  [string]$ExtensionId,
  [string]$Browser
)
$ErrorActionPreference = 'Stop'

$Name = 'com.rogertruong.aside_chats'
$Here = $PSScriptRoot
$NewTab = (Resolve-Path (Join-Path $Here '..\new-tab')).Path

# 1. Python. Prefer the py launcher; skip the Microsoft Store stub that only opens the Store.
$Python = $null
foreach ($candidate in @('py', 'python', 'python3')) {
  $command = Get-Command $candidate -ErrorAction SilentlyContinue
  if (-not $command) { continue }
  $extra = if ($candidate -eq 'py') { @('-3') } else { @() }
  try { $exe = & $command.Source @extra -c 'import sys; print(sys.executable)' 2>$null } catch { continue }
  if ($LASTEXITCODE -eq 0 -and $exe -and (Test-Path $exe.Trim())) { $Python = $exe.Trim(); break }
}
# Aside ships its own Python (with sqlite3) under ~\.aside\runtime; use it if nothing else is installed.
if (-not $Python) {
  foreach ($exe in @("$env:USERPROFILE\.aside\runtime\python\runtime\python.exe", "$HOME\.aside\runtime\python\runtime\python.exe")) {
    if (-not (Test-Path $exe)) { continue }
    & $exe -c 'import sqlite3' 2>$null
    if ($LASTEXITCODE -eq 0) { $Python = $exe; break }
  }
}
if (-not $Python) {
  throw 'Python 3 not found. Install it (winget install Python.Python.3.12), then run this again.'
}

# 2. Aside's profiles folder: the one with a "Local State" file, under Local AppData
# (usually ...\Aside\User Data, like Chrome's).
$UserData = Get-ChildItem $env:LOCALAPPDATA -File -Filter 'Local State' -Recurse -Depth 4 -ErrorAction SilentlyContinue |
  Where-Object { $_.DirectoryName.Substring($env:LOCALAPPDATA.Length) -match 'aside' -and (Test-Path (Join-Path $_.DirectoryName 'Default')) } |
  Select-Object -First 1 -ExpandProperty Directory
if (-not $UserData) { throw "Couldn't find Aside's profiles in $env:LOCALAPPDATA. Is Aside installed and opened once?" }
$AsideDir = if ($UserData.Name -eq 'User Data') { $UserData.Parent.FullName } else { $UserData.FullName }
Write-Host "Aside's profiles: $($UserData.FullName)"

# 3. The extension's ID: Aside records which folder each unpacked extension came from.
if (-not $ExtensionId) {
  $found = & $Python -I (Join-Path $Here 'find_extension.py') $UserData.FullName $NewTab
  $ids = @("$found".Split(' ', [StringSplitOptions]::RemoveEmptyEntries))
  if (-not $ids) {
    throw "Couldn't find Wallpaper New Tab in Aside. Load $NewTab in aside://extensions (Load unpacked) first, or pass -ExtensionId <id>."
  }
} else {
  $ids = @($ExtensionId)
}
foreach ($id in $ids) {
  if ($id -notmatch '^[a-p]{32}$') { throw "Not an extension ID: $id" }
}

# 4. Aside's .exe, used to open its pages (it refuses to let extensions open them).
$NotTheBrowser = 'setup|update|helper|proxy|notification|crash|agent|daemon|uninstall|elevation'
if (-not $Browser) {
  # Installed per user, Chromium-style: ...\Aside\Application\<name>.exe
  $exes = Get-ChildItem (Join-Path $AsideDir 'Application'), $AsideDir -Filter '*.exe' -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -notmatch $NotTheBrowser }
  $Browser = ($exes | Where-Object Name -match 'aside' | Select-Object -First 1 -ExpandProperty FullName)
  if (-not $Browser) { $Browser = $exes | Select-Object -First 1 -ExpandProperty FullName }
}
if (-not $Browser) {
  $Browser = Get-ChildItem "$env:ProgramFiles", "${env:ProgramFiles(x86)}", "$env:LOCALAPPDATA\Programs" -Filter '*aside*.exe' -File -Recurse -Depth 3 -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -notmatch $NotTheBrowser } |
    Select-Object -First 1 -ExpandProperty FullName
}
if (-not $Browser -or -not (Test-Path $Browser)) {
  throw "Couldn't find Aside's .exe. Pass it: -Browser 'C:\path\to\Aside.exe'"
}
Write-Host "Aside: $Browser"

# 5. Write the helper's files: settings, a launcher, and the browser's manifest.
$Utf8 = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText((Join-Path $Here 'config.json'), (@{ browser = $Browser } | ConvertTo-Json), $Utf8)

$Launcher = Join-Path $Here 'aside_chats.bat'
[IO.File]::WriteAllText($Launcher, "@echo off`r`n`"$Python`" -I `"%~dp0aside_chats.py`" %*`r`n", $Utf8)

$Manifest = Join-Path $Here "$Name.json"
$manifestJson = [ordered]@{
  name            = $Name
  description     = 'Lists and starts Aside chats for Wallpaper New Tab'
  path            = $Launcher
  type            = 'stdio'
  allowed_origins = @($ids | ForEach-Object { "chrome-extension://$_/" })
} | ConvertTo-Json
[IO.File]::WriteAllText($Manifest, $manifestJson, $Utf8)

# 6. Register it. A Chromium browser looks under HKCU\Software\<its folder under Local
# AppData>\NativeMessagingHosts, so use that path, plus plain "Aside" in case it differs.
$relative = $AsideDir.Substring($env:LOCALAPPDATA.TrimEnd('\').Length).Trim('\')
$keys = @("HKCU:\Software\$relative\NativeMessagingHosts\$Name", "HKCU:\Software\Aside\NativeMessagingHosts\$Name") |
  Sort-Object -Unique
foreach ($key in $keys) {
  New-Item -Path $key -Force | Out-Null
  Set-Item -Path $key -Value $Manifest
  Write-Host "Registered $key"
}

Write-Host "Installed for extension $($ids -join ', '). Reopen the new tab to see your chats."
