// Turns what Windows prints into plain values. Tested on its own.

// "Power Scheme GUID: 381b…  (Balanced) *"
function parsePlans(text) {
  const plans = [];
  for (const line of String(text).split(/\r?\n/)) {
    const m = line.match(/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})\s+\((.+)\)(\s*\*)?\s*$/i);
    if (m) plans.push({ id: m[1].toLowerCase(), name: m[2], active: Boolean(m[3]) });
  }
  return plans;
}

// The last two numbers of `powercfg /query` are "plugged in" and "on battery",
// in seconds, whatever the Windows language. 0 means never.
function parseTimeout(text) {
  const numbers = String(text).match(/0x[0-9a-f]{8}/gi) ?? [];
  if (numbers.length < 2) return { ac: null, dc: null };
  const [ac, dc] = numbers.slice(-2).map((n) => Math.round(parseInt(n, 16) / 60));
  return { ac, dc };
}

// "WiFi=On" lines -> { wifi: true, bluetooth: false }; null when there is no such radio
function parseRadios(text) {
  const find = (kind) => {
    const m = String(text).match(new RegExp(`^${kind}=(\\w+)`, "mi"));
    return m ? m[1] === "On" : null;
  };
  return { wifi: find("WiFi"), bluetooth: find("Bluetooth") };
}

// The best name for a startup app: what the program calls itself, otherwise
// the registry name without its ".lnk" or long code at the end.
function startupName({ name, title }) {
  if (title) return title;
  return String(name).replace(/\.(lnk|url|exe)$/i, "").replace(/_[0-9A-F]{16,}$/i, "");
}

module.exports = { parsePlans, parseTimeout, parseRadios, startupName };
