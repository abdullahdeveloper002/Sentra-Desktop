# Lists the Wi-Fi and Bluetooth radios, or switches one on or off.
#   radios.ps1                      -> "WiFi=On" / "Bluetooth=Off" lines
#   radios.ps1 -Kind wifi -State on -> "Allowed", "DeniedByUser", "NoRadio"...
param([string]$Kind, [string]$State)
$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]
function Wait-Operation($operation, $type) {
    $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation))
    $task.Wait(-1) | Out-Null
    $task.Result
}
[Windows.Devices.Radios.Radio,Windows.System.Devices,ContentType=WindowsRuntime] | Out-Null
[Windows.Devices.Radios.RadioAccessStatus,Windows.System.Devices,ContentType=WindowsRuntime] | Out-Null

Wait-Operation ([Windows.Devices.Radios.Radio]::RequestAccessAsync()) ([Windows.Devices.Radios.RadioAccessStatus]) | Out-Null
$radios = Wait-Operation ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])

if (-not $Kind) {
    foreach ($radio in $radios) { "$($radio.Kind)=$($radio.State)" }
    exit 0
}
$wanted = if ($Kind -eq 'wifi') { 'WiFi' } else { 'Bluetooth' }
$radio = $radios | Where-Object { "$($_.Kind)" -eq $wanted } | Select-Object -First 1
if (-not $radio) { "NoRadio"; exit 0 }
$target = if ($State -eq 'on') { 'On' } else { 'Off' }
"$(Wait-Operation ($radio.SetStateAsync($target)) ([Windows.Devices.Radios.RadioAccessStatus]))"
