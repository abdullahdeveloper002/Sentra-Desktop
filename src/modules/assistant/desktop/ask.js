// The question Jarvis asks before it does a task.
// Pure functions (no Electron, no system access), so they are easy to test.

const { humanizeSeconds } = require("../../../shared/desktop/time");

const APP_LABELS = {
  explorer: "File Explorer", terminal: "Terminal", taskmanager: "Task Manager", snipping: "Snipping Tool",
  vscode: "VS Code", powerpoint: "PowerPoint", controlpanel: "Control Panel", store: "Microsoft Store",
};

const title = (word) => APP_LABELS[word] ?? word.charAt(0).toUpperCase() + word.slice(1);
const q = (message, detail = "Jarvis is waiting for your answer.") => ({ message, detail });

// These already show their own warning, or only stop something that was going to happen.
function asksItself(type, value) {
  if (type === "power") return value !== "lock"; // "cancel" must never be held back
  if (type === "note") return value === "clear";
  if (type === "radio") return value === "bluetooth:off";
  return ["schedule", "close", "recyclebin"].includes(type);
}

// Returns { message, detail }, or null when no extra question is needed.
// `names` turns ids into the names the person knows: { routine(id), shortcut(id) }
function question(type, value, names = {}) {
  const v = value.toLowerCase();
  if (asksItself(type, v)) return null;

  switch (type) {
    case "power":
      return q("Lock the laptop?");
    case "routine":
      return q(`Start “${names.routine?.(value) ?? "this routine"}”?`);
    case "shortcut":
      return q(`Open “${names.shortcut?.(value) ?? "this shortcut"}”?`);
    case "launch":
      return q(`Open ${title(v)}?`);
    case "chrome": {
      const [name, flag] = value.split("|");
      const window = flag === "new" ? "a new Chrome window" : "Chrome";
      return q(name.trim() ? `Open ${window} with the “${name.trim()}” profile?` : `Open ${window}?`);
    }
    case "folder":
      return q(`Open your ${title(v)} folder?`);
    case "website":
      return q(`Open the website ${v}?`);
    case "search":
      return v.startsWith("youtube:")
        ? q(`Search YouTube for “${value.slice(8)}”?`)
        : q(`Search the web for “${value}”?`);
    case "find":
      return q(`Search your files for “${value}”?`);
    case "volume":
      if (v === "mute") return q("Mute the sound?");
      if (v === "unmute") return q("Turn the sound back on?");
      if (v === "up" || v === "down") return q(`Turn the volume ${v}?`);
      return q(`Set the volume to ${v}%?`);
    case "brightness":
      if (v.startsWith("+")) return q("Turn the brightness up?");
      if (v.startsWith("-")) return q("Turn the brightness down?");
      return q(`Set the brightness to ${v}%?`);
    case "media":
      if (v === "next") return q("Skip to the next track?");
      if (v === "previous") return q("Go back to the previous track?");
      return q("Play or pause the music?");
    case "desktop":
      return q("Show the desktop?");
    case "screenshot":
      return q("Take a screenshot?");
    case "timer": {
      if (v === "cancel") return q("Cancel all timers?");
      const [first, ...rest] = value.split(":");
      const time = humanizeSeconds(Math.round(Number(first)) || 0);
      const label = rest.join(":").trim();
      return label ? q(`Remind you in ${time}?`, label) : q(`Start a timer for ${time}?`);
    }
    case "note":
      return q("Save this note?", value.replace(/^add:/i, "").trim().slice(0, 300));
    case "radio": {
      const [kind, state] = v.split(":");
      const name = kind === "wifi" ? "Wi-Fi" : "Bluetooth";
      return q(`Turn ${name} ${state}?`, kind === "wifi" && state === "off" ? "You will lose the internet connection." : undefined);
    }
    case "dark":
      return q(v === "on" ? "Turn on Windows dark mode?" : "Switch Windows to light mode?");
    default:
      return null; // not on the list, so it is refused anyway
  }
}

module.exports = { question };
