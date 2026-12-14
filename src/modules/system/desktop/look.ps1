# Reads or changes a few everyday Windows options of the signed-in user.
#   look.ps1                              -> JSON: {"dark":true,"extensions":false,"hidden":false}
#   look.ps1 -Name dark -Value 1          -> "ok"
# -Root exists so this can be tried on a throwaway registry key.
param([string]$Name, [string]$Value, [string]$Root = "HKCU:\Software\Microsoft\Windows\CurrentVersion")
$ErrorActionPreference = "Stop"
$theme = "$Root\Themes\Personalize"
$explorer = "$Root\Explorer\Advanced"

function Read-Number($key, $property, $fallback) {
    try { [int](Get-ItemProperty -Path $key -Name $property).$property } catch { $fallback }
}
function Write-Number($key, $property, $number) {
    if (-not (Test-Path $key)) { New-Item -Path $key -Force | Out-Null }
    Set-ItemProperty -Path $key -Name $property -Value $number -Type DWord
}

if (-not $Name) {
    @{
        dark       = (Read-Number $theme "AppsUseLightTheme" 1) -eq 0
        extensions = (Read-Number $explorer "HideFileExt" 1) -eq 0
        hidden     = (Read-Number $explorer "Hidden" 2) -eq 1
    } | ConvertTo-Json -Compress
    exit 0
}

$on = $Value -eq "1"
switch ($Name) {
    "dark" {
        Write-Number $theme "AppsUseLightTheme" $(if ($on) { 0 } else { 1 })
        Write-Number $theme "SystemUsesLightTheme" $(if ($on) { 0 } else { 1 })
    }
    "extensions" { Write-Number $explorer "HideFileExt" $(if ($on) { 0 } else { 1 }) }
    "hidden" { Write-Number $explorer "Hidden" $(if ($on) { 1 } else { 2 }) }
    default { throw "Unknown option" }
}

# tell open windows to redraw, so nobody has to sign out
Add-Type -Namespace Pcc -Name Win -MemberDefinition @'
[DllImport("user32.dll", CharSet = CharSet.Unicode)]
public static extern System.IntPtr SendMessageTimeout(System.IntPtr hWnd, uint msg, System.UIntPtr wParam, string lParam, uint flags, uint timeout, out System.UIntPtr result);
[DllImport("shell32.dll")]
public static extern void SHChangeNotify(int eventId, uint flags, System.IntPtr item1, System.IntPtr item2);
'@
$result = [System.UIntPtr]::Zero
if ($Name -eq "dark") {
    [Pcc.Win]::SendMessageTimeout([System.IntPtr]0xffff, 0x1A, [System.UIntPtr]::Zero, "ImmersiveColorSet", 2, 2000, [ref]$result) | Out-Null
} else {
    [Pcc.Win]::SHChangeNotify(0x08000000, 0x1000, [System.IntPtr]::Zero, [System.IntPtr]::Zero)
}
"ok"
