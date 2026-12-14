# The programs that start with Windows, and switching them off and on the same
# way Task Manager does (nothing is deleted).
#   startup-apps.ps1                                  -> JSON list
#   startup-apps.ps1 -Enabled 0                       -> switches $env:PCC_NAME from $env:PCC_SOURCE
# Names come in through the environment, so they are never part of the script.
param([string]$Enabled, [string]$Root = "HKCU:\Software\Microsoft\Windows\CurrentVersion")
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$approved = @{ run = "$Root\Explorer\StartupApproved\Run"; folder = "$Root\Explorer\StartupApproved\StartupFolder" }

if ($Enabled) {
    $key = $approved[$env:PCC_SOURCE]
    if (-not $key -or -not $env:PCC_NAME) { throw "Unknown startup app" }
    if (-not (Test-Path $key)) { New-Item -Path $key -Force | Out-Null }
    $bytes = New-Object byte[] 12
    if ($Enabled -eq "1") {
        $bytes[0] = 2
    } else {
        $bytes[0] = 3
        [System.BitConverter]::GetBytes([System.DateTime]::UtcNow.ToFileTimeUtc()).CopyTo($bytes, 4)
    }
    New-ItemProperty -Path $key -Name $env:PCC_NAME -Value $bytes -PropertyType Binary -Force | Out-Null
    "ok"
    exit 0
}

# an odd first byte means "switched off"
function Test-On($key, $name) {
    try { $bytes = (Get-ItemProperty -Path $key -Name $name).$name; ($bytes[0] % 2) -eq 0 } catch { $true }
}

# the name the program calls itself ("Microsoft Edge"), and its file ("msedge.exe")
function Get-Program($command) {
    $text = [Environment]::ExpandEnvironmentVariables("$command").Trim()
    if ($text -match '^"([^"]+)"') { $path = $Matches[1] }
    elseif ($text -match '^(.+?\.(exe|lnk|bat|cmd))(\s|$)') { $path = $Matches[1] }
    else { return @{ title = ""; file = "" } }
    if ($path -like "*.lnk") {
        try { $path = (New-Object -ComObject WScript.Shell).CreateShortcut($path).TargetPath } catch { }
    }
    $title = ""
    try { $title = "$((Get-Item -LiteralPath $path).VersionInfo.FileDescription)".Trim() } catch { }
    @{ title = $title; file = (Split-Path $path -Leaf) }
}

$items = New-Object System.Collections.ArrayList
function Add-RunKey($path, $approvedKey, $source) {
    if (-not (Test-Path $path)) { return }
    $key = Get-Item -Path $path
    foreach ($name in $key.GetValueNames()) {
        if (-not $name) { continue }
        $program = Get-Program $key.GetValue($name)
        [void]$items.Add(@{ source = $source; name = $name; title = $program.title; file = $program.file; command = "$($key.GetValue($name))"; enabled = [bool](Test-On $approvedKey $name) })
    }
}
function Add-Folder($folder, $approvedKey, $source) {
    if (-not $folder -or -not (Test-Path $folder)) { return }
    foreach ($file in Get-ChildItem -LiteralPath $folder -File) {
        if ($file.Name -eq "desktop.ini") { continue }
        $program = Get-Program "`"$($file.FullName)`""
        [void]$items.Add(@{ source = $source; name = $file.Name; title = $program.title; file = $program.file; command = $file.FullName; enabled = [bool](Test-On $approvedKey $file.Name) })
    }
}

Add-RunKey "$Root\Run" $approved.run "run"
Add-Folder ([Environment]::GetFolderPath("Startup")) $approved.folder "folder"

# installed for every user: shown, but only an administrator may change these
$machine = "HKLM:\Software\Microsoft\Windows\CurrentVersion"
Add-RunKey "$machine\Run" "$machine\Explorer\StartupApproved\Run" "all"
Add-RunKey "HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run" "$machine\Explorer\StartupApproved\Run32" "all"
Add-Folder ([Environment]::GetFolderPath("CommonStartup")) "$machine\Explorer\StartupApproved\StartupFolder" "all"

ConvertTo-Json -InputObject @($items) -Compress
