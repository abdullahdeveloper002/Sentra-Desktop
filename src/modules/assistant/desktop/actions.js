// The list of everything the assistant is allowed to do. The voice rules and the
// local AI go through perform(type, value) — if it isn't here, it can't be done.
// The real work is done by the other modules, passed in as `services`.

const { CLOSE_NAMES } = require("./rules");
const { question } = require("./ask");
const { humanizeSeconds } = require("../../../shared/desktop/time");

const JOKES = [
  "Why do programmers prefer dark mode? Because light attracts bugs.",
  "I told my computer I needed a break. It froze.",
  "There are 10 kinds of people: those who understand binary, and those who don't.",
  "Why was the computer cold? It left its Windows open.",
  "A SQL query walks into a bar, goes up to two tables and asks: may I join you?",
  "I would tell you a UDP joke, but you might not get it.",
];

const HELP =
  "I can open apps, folders and websites, search the web, control volume, brightness and media, " +
  "take screenshots, set timers and reminders, keep notes, find your files, start your routines, " +
  "switch Wi-Fi, Bluetooth and dark mode, report on your system, close programs, and lock, sleep, restart or shut down your laptop, now or later.";

const pick = (list) => list[Math.floor(Math.random() * list.length)];

function createActions({ services, emit, confirm }) {
  const { stats, controls, apps, programs, notes, timers, screenshot, files, routines, system, settings } = services;

  const names = {
    routine: (id) => routines.list().find((r) => r.id === id)?.name,
    shortcut: (id) => apps.shortcuts().find((s) => s.id === id)?.name,
  };

  // ---------- do something ----------
  async function run(type, value) {
    const lower = value.toLowerCase();
    switch (type) {
      case "power": {
        const planned = lower === "cancel" ? timers.cancelPower() : 0;
        const result = await controls.power(lower);
        return { label: `Power: ${lower}`, ...(planned ? { ok: true } : result) };
      }
      case "schedule": {
        const [action, seconds] = lower.split(":");
        return { label: `Schedule: ${action}`, ...(await timers.schedule(action, Number(seconds))) };
      }
      case "routine": {
        const result = await routines.run(value);
        const missed = result.failed?.length ? `${result.name} is on, but I couldn't do: ${result.failed.join(", ")}.` : undefined;
        return { label: result.name ?? "Routine", ...result, reply: missed };
      }
      case "radio": {
        const [kind, state] = lower.split(":");
        return { label: `${kind === "wifi" ? "Wi-Fi" : "Bluetooth"} ${state}`, ...(await system.setRadio(kind, state === "on")) };
      }
      case "dark":
        return { label: `Windows ${lower === "on" ? "dark" : "light"} mode`, ...(await system.setDark(lower === "on")) };
      case "shortcut":
        return { label: "Shortcut", ...(await apps.openShortcut(value)) };
      case "find": {
        const { results } = await files.search(value);
        emit({ type: "navigate", page: "files", query: value });
        const reply = results.length
          ? `I found ${results.length} file${results.length === 1 ? "" : "s"}. The newest is ${results[0].name}.`
          : `I couldn't find a file called ${value}.`;
        return { label: `Find: ${value}`, ok: true, reply };
      }
      case "volume":
        return { label: `Volume: ${lower}`, ...(await controls.volume(lower)) };
      case "brightness":
        return { label: `Brightness: ${lower}`, ...(await controls.setBrightness(lower)) };
      case "media":
        return { label: `Media: ${lower}`, ...(await controls.media(lower)) };
      case "desktop":
        return { label: "Show desktop", ...(await controls.showDesktop()) };
      case "recyclebin":
        return { label: "Empty Recycle Bin", ...(await controls.emptyRecycleBin()) };
      case "launch":
        return { label: `Open ${lower}`, ...(await apps.launch(lower)) };
      case "chrome": {
        const result = await apps.openChrome(value);
        return { label: result.profile ? `Open Chrome (${result.profile})` : "Open Chrome", ...result };
      }
      case "folder":
        return { label: `Open ${lower} folder`, ...(await apps.openFolder(lower)) };
      case "website":
        return { label: `Open ${lower}`, ...(await apps.openWebsite(lower)) };
      case "search": {
        const youtube = lower.startsWith("youtube:");
        return { label: "Web search", ...(await apps.search(youtube ? value.slice(8) : value, youtube)) };
      }
      case "close": {
        const exe = Object.values(CLOSE_NAMES).find((n) => n.toLowerCase() === lower) || CLOSE_NAMES[lower];
        if (!exe) return { label: `Close ${value}`, ok: false, error: "I can't close that program" };
        return { label: `Close ${exe}`, ...(await programs.kill(exe)) };
      }
      case "screenshot":
        return { label: "Screenshot", ...(await screenshot.capture()) };
      case "timer": {
        if (lower === "cancel") return { label: "Cancel timers", ...timers.cancelAll() };
        const [first, ...rest] = value.split(":");
        const seconds = Math.round(Number(first));
        const result = timers.start(seconds, rest.join(":").trim().slice(0, 120));
        return { label: result.ok ? `Timer: ${humanizeSeconds(seconds)}` : "Timer", ...result };
      }
      case "note": {
        if (lower === "clear") return { label: "Clear notes", ...(await notes.clear()) };
        return { label: "Note saved", ...notes.add(value.replace(/^add:/i, "")) };
      }
      default:
        return { label: `Unknown: ${type}`, ok: false, error: "Not allowed" };
    }
  }

  // every task goes through here, so this is where permission is asked
  async function perform(type, value) {
    try {
      const wanted = String(value ?? "").trim();
      const ask = settings.read().askFirst ? question(type, wanted, names) : null;
      if (ask && !(await confirm(ask.message, ask.detail, "ask"))) {
        return { label: ask.message.replace(/\?$/, ""), ok: false, error: "Cancelled" };
      }
      const result = await run(type, wanted);
      return ask ? { ...result, approved: true } : result; // approved = you pressed Yes
    } catch (err) {
      return { label: type, ok: false, error: err.message };
    }
  }

  // ---------- answer a question ----------
  async function info(kind) {
    switch (kind) {
      case "time":
        return `It's ${new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}.`;
      case "date":
        return `Today is ${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}.`;
      case "battery": {
        const b = await stats.getBattery();
        if (!b.present) return "I can't find a battery on this computer.";
        return `Battery is at ${b.percent} percent${b.charging ? " and plugged in" : ""}.`;
      }
      case "network": {
        const n = await stats.getNetwork();
        if (!n.online) return "You appear to be offline.";
        return n.name ? `You're online, connected to ${n.name}.` : "You're online.";
      }
      case "top": {
        const [first, second] = await programs.list();
        return `${first.name.replace(/\.exe$/i, "")} is using the most memory, about ${Math.round(first.mb)} megabytes, followed by ${second.name.replace(/\.exe$/i, "")}.`;
      }
      case "timers": {
        const list = timers.list();
        if (!list.length) return "You have no timers running.";
        return list
          .map((t) => `${t.label || "A timer"} has ${humanizeSeconds(Math.max(1, Math.round((t.endsAt - Date.now()) / 1000)))} left.`)
          .join(" ");
      }
      case "notes": {
        const all = notes.all();
        if (!all.length) return "You have no notes yet.";
        const latest = all.slice(-5).map((n, i) => `${i + 1}: ${n.text}.`).join(" ");
        return `You have ${all.length} note${all.length === 1 ? "" : "s"}. ${latest}`;
      }
      case "help":
        return HELP;
      case "joke":
        return pick(JOKES);
      case "thanks":
        return pick(["My pleasure.", "Any time.", "Happy to help."]);
      case "greeting": {
        const h = new Date().getHours();
        const hello = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
        return `${hello}. All systems are ready. What can I do for you?`;
      }
      default:
        break;
    }

    const s = await stats.getStats();
    switch (kind) {
      case "cpu":
        return `The processor is at ${s.cpu} percent.`;
      case "memory":
        return `Memory is ${s.memPercent} percent full: ${s.memUsedGb.toFixed(1)} of ${s.memTotalGb.toFixed(1)} gigabytes.`;
      case "disk":
        return s.disk
          ? `You have ${Math.round(s.disk.totalGb - s.disk.usedGb)} gigabytes free out of ${Math.round(s.disk.totalGb)}.`
          : "I couldn't read the disk.";
      case "uptime":
        return `This laptop has been on for ${Math.round(s.uptimeHours)} hours.`;
      case "status": {
        const b = await stats.getBattery();
        const warnings = [];
        if (s.memPercent >= 85) warnings.push("memory is nearly full, so closing a few programs would help");
        if (s.cpu >= 90) warnings.push("the processor is very busy");
        if (s.disk && s.disk.percent >= 90) warnings.push("the disk is nearly full");
        return (
          `Processor at ${s.cpu} percent, memory ${s.memPercent} percent, disk ${s.disk?.percent ?? "unknown"} percent` +
          (b.present ? `, battery ${b.percent} percent${b.charging ? " and plugged in" : ""}` : "") +
          `. ` +
          (warnings.length ? `Note: ${warnings.join(", and ")}.` : "Everything looks fine.")
        );
      }
      default:
        return "I don't know that yet.";
    }
  }

  return { perform, info };
}

module.exports = { createActions };
