# Reads and sets the real Windows speaker volume (0-100) using the Core Audio API.
#   -Action get | set | mute | unmute | togglemute
param([string]$Action = "get", [int]$Value = 0)

$ErrorActionPreference = "Stop"

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int f(); int g(); int h(); int i();
  int SetMasterVolumeLevelScalar(float level, Guid context);
  int j();
  int GetMasterVolumeLevelScalar(out float level);
  int k(); int l(); int m(); int n();
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, Guid context);
  int GetMute(out bool mute);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  int Activate(ref Guid id, int clsCtx, int activationParams, out IAudioEndpointVolume volume);
}

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  int f();
  int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device);
}

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumeratorComObject { }

public class SpeakerVolume {
  static IAudioEndpointVolume Endpoint() {
    var enumerator = new MMDeviceEnumeratorComObject() as IMMDeviceEnumerator;
    IMMDevice device;
    Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(0, 1, out device));
    IAudioEndpointVolume volume;
    Guid id = typeof(IAudioEndpointVolume).GUID;
    Marshal.ThrowExceptionForHR(device.Activate(ref id, 23, 0, out volume));
    return volume;
  }
  public static int GetLevel() { float v; Marshal.ThrowExceptionForHR(Endpoint().GetMasterVolumeLevelScalar(out v)); return (int)Math.Round(v * 100); }
  public static void SetLevel(int percent) { Marshal.ThrowExceptionForHR(Endpoint().SetMasterVolumeLevelScalar(percent / 100f, Guid.Empty)); }
  public static bool GetMuted() { bool m; Marshal.ThrowExceptionForHR(Endpoint().GetMute(out m)); return m; }
  public static void SetMuted(bool mute) { Marshal.ThrowExceptionForHR(Endpoint().SetMute(mute, Guid.Empty)); }
}
"@

switch ($Action) {
  "up"         { [SpeakerVolume]::SetLevel([Math]::Min(100, [SpeakerVolume]::GetLevel() + 10)); [SpeakerVolume]::SetMuted($false) }
  "down"       { [SpeakerVolume]::SetLevel([Math]::Max(0, [SpeakerVolume]::GetLevel() - 10)) }
  "set"     { [SpeakerVolume]::SetLevel([Math]::Max(0, [Math]::Min(100, $Value))); [SpeakerVolume]::SetMuted($false) }
  "mute"       { [SpeakerVolume]::SetMuted($true) }
  "unmute"     { [SpeakerVolume]::SetMuted($false) }
  "togglemute" { [SpeakerVolume]::SetMuted(-not [SpeakerVolume]::GetMuted()) }
}

@{ level = [SpeakerVolume]::GetLevel(); muted = [SpeakerVolume]::GetMuted() } | ConvertTo-Json -Compress
