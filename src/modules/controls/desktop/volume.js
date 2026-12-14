// The real Windows speaker level (see audio.ps1).

const path = require("node:path");
const { run, ok, fail } = require("../../../shared/desktop/shell");

const SCRIPT = path.join(__dirname, "audio.ps1");

async function audio(action, value = 0) {
  const out = await run("powershell.exe", [
    "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
    "-File", SCRIPT, "-Action", action, "-Value", String(value),
  ]);
  return JSON.parse(out.trim()); // { level, muted }
}

async function getVolume() {
  try {
    return { supported: true, ...(await audio("get")) };
  } catch {
    return { supported: false };
  }
}

// action: "up", "down", "mute", "unmute", "togglemute" or a number 0-100
async function volume(action) {
  const a = String(action).trim();
  try {
    if (/^\d{1,3}$/.test(a)) return ok(await audio("set", Math.min(100, Number(a))));
    if (["up", "down", "mute", "unmute", "togglemute"].includes(a)) return ok(await audio(a));
    return fail("Unknown volume action");
  } catch {
    return fail("Could not change the volume (is a speaker connected?)");
  }
}

module.exports = { getVolume, volume };
