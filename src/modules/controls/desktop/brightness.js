// Screen brightness (laptop screens only).

const { powershell, ok, fail } = require("../../../shared/desktop/shell");

async function getBrightness() {
  try {
    const out = await powershell(
      "(Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness | Select-Object -First 1).CurrentBrightness"
    );
    const value = parseInt(out.trim(), 10);
    return Number.isFinite(value) ? { supported: true, value } : { supported: false };
  } catch {
    return { supported: false };
  }
}

// value: a number, or a change such as "+20" / "-20"
async function setBrightness(value) {
  const text = String(value).trim();
  let n = Math.round(Number(text));
  if (!Number.isFinite(n)) return fail("Brightness must be a number");
  if (/^[+-]/.test(text)) {
    const now = await getBrightness();
    if (!now.supported) return fail("This screen does not support brightness control");
    n = now.value + n;
  }
  const safe = Math.min(100, Math.max(5, n)); // never go fully black
  try {
    await powershell(
      `Invoke-CimMethod -InputObject (Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods | Select-Object -First 1) -MethodName WmiSetBrightness -Arguments @{Timeout=[uint32]1;Brightness=[byte]${safe}} | Out-Null`
    );
    return ok({ value: safe });
  } catch {
    return fail("This screen does not support brightness control");
  }
}

module.exports = { getBrightness, setBrightness };
