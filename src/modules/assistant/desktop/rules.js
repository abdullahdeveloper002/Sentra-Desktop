// The "ears-to-actions" part: turns a sentence like "Jarvis, set the volume to 40
// and open notepad" into a list of steps. Pure functions only (no Electron, no
// system access), so it is easy to test. Works fully offline, no AI needed.
//
// A step is one of:
//   { action: { type, value }, reply }   do something on the PC
//   { info: "time" }                     answer a question about the PC
//   { say: "text" }                      just say something
//   { control: "quiet" }                 stop talking

const { humanizeSeconds } = require("../../../shared/desktop/time");
const { findProfile, wantsNewWindow } = require("../../apps/desktop/chrome");

// ---------- names the user can say ----------

const APP_NAMES = {
  notepad: "notepad", calculator: "calculator", calc: "calculator",
  "file explorer": "explorer", explorer: "explorer", files: "explorer", "my computer": "explorer", "this pc": "explorer",
  terminal: "terminal", "command prompt": "terminal", powershell: "terminal", "windows terminal": "terminal",
  "task manager": "taskmanager", settings: "settings", "windows settings": "settings",
  paint: "paint", "snipping tool": "snipping", snip: "snipping",
  chrome: "chrome", "google chrome": "chrome", edge: "edge", "microsoft edge": "edge", browser: "edge",
  "vs code": "vscode", vscode: "vscode", "visual studio code": "vscode", code: "vscode",
  word: "word", "microsoft word": "word", excel: "excel", "microsoft excel": "excel",
  powerpoint: "powerpoint", camera: "camera", clock: "clock", alarms: "clock",
  store: "store", "microsoft store": "store", "control panel": "controlpanel",
};

const FOLDER_NAMES = {
  downloads: "downloads", "download folder": "downloads", documents: "documents", "my documents": "documents",
  desktop: "desktop", pictures: "pictures", photos: "pictures", music: "music", videos: "videos",
};

const SITE_NAMES = [
  "youtube", "google", "gmail", "github", "whatsapp", "maps", "drive", "chatgpt", "claude", "facebook",
  "instagram", "twitter", "linkedin", "netflix", "amazon", "wikipedia", "stackoverflow", "vercel",
];

// What can be closed by voice (spoken name -> program).
const CLOSE_NAMES = {
  notepad: "notepad.exe", chrome: "chrome.exe", "google chrome": "chrome.exe", edge: "msedge.exe",
  "microsoft edge": "msedge.exe", calculator: "CalculatorApp.exe", paint: "mspaint.exe",
  word: "WINWORD.EXE", excel: "EXCEL.EXE", powerpoint: "POWERPNT.EXE", "vs code": "Code.exe",
  vscode: "Code.exe", terminal: "WindowsTerminal.exe", spotify: "Spotify.exe", discord: "Discord.exe",
  whatsapp: "WhatsApp.exe", teams: "ms-teams.exe", zoom: "Zoom.exe", firefox: "firefox.exe",
};

// ---------- text cleaning ----------

const UNITS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19,
};
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

// "forty five" -> "45", "one hundred" -> "100"
function normalizeNumbers(text) {
  const tokens = text.split(/\s+/);
  const out = [];
  let i = 0;
  while (i < tokens.length) {
    const w = tokens[i];
    if (UNITS[w] === undefined && TENS[w] === undefined && w !== "hundred") {
      out.push(w);
      i++;
      continue;
    }
    let value = 0;
    while (i < tokens.length) {
      const t = tokens[i];
      if (UNITS[t] !== undefined) value += UNITS[t];
      else if (TENS[t] !== undefined) value += TENS[t];
      else if (t === "hundred") value = (value || 1) * 100;
      else break;
      i++;
    }
    out.push(String(value));
  }
  return out.join(" ");
}

function clean(raw) {
  let t = String(raw || "").toLowerCase();
  t = t.replace(/&/g, " and ").replace(/wi[- ]fi/g, "wifi").replace(/\bpercent\b|%/g, " percent ");
  t = t.replace(/[^a-z0-9:'.\s/-]/g, " ").replace(/[-]/g, " ");
  t = t.replace(/\s+/g, " ").trim();
  t = t.replace(/^(hey |ok |okay |hi )?jarvis\b[ ,.]*/, "");
  t = t.replace(/^(please |could you |can you |would you |will you |i want you to |i need you to |go ahead and )+/, "");
  t = t.replace(/ (please|for me|now)$/, "").replace(/\.$/, "");
  t = t.replace(/\ba hundred\b/g, "100");
  return normalizeNumbers(t).replace(/\s+/g, " ").trim();
}

// ---------- durations ----------

function parseDuration(text) {
  const t = clean(text);
  let seconds = 0;
  if (/\bhalf (an|a) hour\b/.test(t)) seconds += 1800;
  if (/\bquarter (of )?(an|a) hour\b/.test(t)) seconds += 900;
  const re = /(\d+(?:\.\d+)?)\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/g;
  let m;
  while ((m = re.exec(t))) {
    const n = parseFloat(m[1]);
    const unit = m[2][0];
    seconds += unit === "h" ? n * 3600 : unit === "m" ? n * 60 : n;
  }
  if (!seconds) {
    if (/\b(an|a|one) hour\b/.test(t)) seconds = 3600;
    else if (/\b(a|one) minute\b/.test(t)) seconds = 60;
    else if (/\b(a|one) second\b/.test(t)) seconds = 1;
  }
  seconds = Math.round(seconds);
  return seconds >= 1 && seconds <= 86400 ? seconds : null;
}

// ---------- rules ----------

const act = (type, value, reply) => ({ action: { type, value: String(value) }, reply });
const RULES = [];
const rule = (re, build) => RULES.push({ re, build });

const MACHINE = "(?:the |my )?(?:pc|computer|laptop|system|machine|device)";

// the assistant itself
rule(/^(stop talking|stop speaking|be quiet|quiet|shut up|enough|that's enough|that is enough)$/, () => ({ control: "quiet" }));

// finding your own files (before the web search and the status rules)
rule(/^(?:find|locate)(?: me)?(?: my| the| a| an)?(?: file| files| document)?(?: called| named)? (.+?)(?: file| document)?$|^search (?:my )?(?:files|laptop|computer|pc) for (.+)$|^where(?: is|'s| are) my (.+?)(?: file| document)?$/, (m) => {
  const words = (m[1] || m[2] || m[3]).trim();
  return act("find", words, `Looking for ${words}.`);
});

// Wi-Fi, Bluetooth and dark mode (before the "am I online" rule)
rule(/^(?:turn|switch) (on|off) (?:the |my )?(wifi|bluetooth)$|^(?:turn|switch) (?:the |my )?(wifi|bluetooth) (on|off)$|^(wifi|bluetooth) (on|off)$/, (m) => {
  const kind = m[2] || m[3] || m[5];
  const state = m[1] || m[4] || m[6];
  return act("radio", `${kind}:${state}`, `${kind === "wifi" ? "Wi-Fi" : "Bluetooth"} is ${state}.`);
});
rule(/^(?:turn on|switch to|enable|use) (dark|light) (?:mode|theme)$|^(dark|light) (?:mode|theme)(?: on)?$/, (m) => {
  const mode = m[1] || m[2];
  return act("dark", mode === "dark" ? "on" : "off", `Windows is now in ${mode} mode.`);
});
rule(/^(?:turn off|disable) dark (?:mode|theme)$/, () => act("dark", "off", "Windows is now in light mode."));

// "shut down in 30 minutes"
rule(new RegExp(`^(shut ?down|power off|(?:turn|switch) off(?= ${MACHINE})|restart|reboot|sleep|go to sleep)(?: ${MACHINE})? (?:in|after) (.+)$`), (m) => {
  const s = parseDuration(m[2]);
  if (!s) return { say: "When should I do that?" };
  const action = /restart|reboot/.test(m[1]) ? "restart" : /sleep/.test(m[1]) ? "sleep" : "shutdown";
  const verb = action === "shutdown" ? "shut down" : action;
  return act("schedule", `${action}:${s}`, `Okay, I'll ${verb} in ${humanizeSeconds(s)}.`);
});

// power
rule(/\b(cancel|abort|stop)\b.*\b(shut ?down|restart|reboot)\b/, () => act("power", "cancel", "Cancelled."));
rule(new RegExp(`^lock(?: ${MACHINE}| (?:the |my )?screen| it)?$`), () => act("power", "lock", "Locking the PC."));
rule(new RegExp(`^(?:go to sleep|sleep|sleep mode|hibernate|(?:put|send) ${MACHINE.replace("(?:the |my )?", "(?:the |my |it )?")} to sleep|sleep ${MACHINE})$`), () => act("power", "sleep", "Going to sleep."));
rule(new RegExp(`^(?:restart|reboot)(?: ${MACHINE})?$`), () => act("power", "restart", "Restarting in ten seconds."));
rule(new RegExp(`^(?:shut ?down|power off)(?: ${MACHINE})?$|^(?:turn|switch) off ${MACHINE}$`), () => act("power", "shutdown", "Shutting down in ten seconds."));

// brightness (before volume, because "turn up the brightness" contains "turn up")
rule(/\b(max|maximum|full) brightness\b|\bbrightness (to )?(max|maximum|full)\b/, () => act("brightness", 100, "Brightness at maximum."));
rule(/\bbrightness\b.*?\b(\d{1,3})\b/, (m) => act("brightness", Math.min(100, +m[1]), `Brightness set to ${Math.min(100, +m[1])} percent.`));
rule(/\b(brighter|increase (the )?brightness|brightness up|raise (the )?brightness|turn up (the )?brightness)\b/, () => act("brightness", "+20", "Brightness up."));
rule(/\b(dimmer|decrease (the )?brightness|brightness down|lower (the )?brightness|dim( the)?( screen| display)?|turn down (the )?brightness)\b/, () => act("brightness", "-20", "Brightness down."));

// volume
rule(/\b(max|maximum|full) volume\b|\bvolume (to )?(max|maximum|full)\b/, () => act("volume", 100, "Volume at maximum."));
rule(/\bvolume\b.*?\b(\d{1,3})\b/, (m) => act("volume", Math.min(100, +m[1]), `Volume set to ${Math.min(100, +m[1])} percent.`));
rule(/\bun ?mute\b/, () => act("volume", "unmute", "Sound is back on."));
rule(/^(mute|silence)( the)?( sound| volume| audio| pc| laptop| computer)?$/, () => act("volume", "mute", "Muted."));
rule(/\b(volume up|turn it up|turn up( the)?( volume)?|louder|increase( the)? volume|raise( the)? volume|up the volume)\b/, () => act("volume", "up", "Volume up."));
rule(/\b(volume down|turn it down|turn down( the)?( volume)?|quieter|softer|lower( the)? volume|decrease( the)? volume|reduce( the)? volume|down the volume)\b/, () => act("volume", "down", "Volume down."));

// media
rule(/^(pause|resume|play|play pause|(pause|resume|play|stop) (the )?(music|song|video|media|playback|track))$/, () => act("media", "playpause", "Done."));
rule(/^(next( song| track| video)?|skip( this| the)?( song| track| video)?|play next( song| track)?)$/, () => act("media", "next", "Next track."));
rule(/^(previous( song| track| video)?|go back( a song)?|last (song|track)|play previous( song| track)?)$/, () => act("media", "previous", "Previous track."));

// screen
rule(/\b(screenshot|screen ?shot|screen capture|capture (the |my )?screen|snap (the |my )?screen)\b/, () => act("screenshot", "", "Screenshot saved."));
rule(/\b(show|go to|display) (the |my )?desktop\b|\bminimi[sz]e (all|everything|all windows|windows)\b/, () => act("desktop", "show", "Showing the desktop."));

// timers and reminders
rule(/\b(cancel|stop|clear|delete|remove)\b.*\b(timers?|alarms?|reminders?)\b/, () => act("timer", "cancel", "Timers cleared."));
rule(/\b(what|which|any|show|list|how long|how much time)\b.*\b(timers?|alarms?|reminders?|left)\b/, () => ({ info: "timers" }));
rule(/\bremind me (?:to |about |that )?(.+?) (?:in|after) (.+)$/, (m) => {
  const s = parseDuration(m[2]);
  return s ? act("timer", `${s}:${m[1]}`, `Okay, I'll remind you in ${humanizeSeconds(s)}.`) : { say: "For how long should I wait?" };
});
rule(/\b(?:set|start|create|make)\b.*?\b(?:timer|alarm|countdown)\b(?: for| of)? ?(.*)$|\btimer (?:for )?(.+)$|\bwake me (?:up )?in (.+)$/, (m) => {
  const s = parseDuration(m[1] || m[2] || m[3] || "");
  return s ? act("timer", s, `Timer set for ${humanizeSeconds(s)}.`) : { say: "For how long should I set the timer?" };
});

// notes
rule(/\b(clear|delete|erase|remove)\b.*\bnotes?\b/, () => act("note", "clear", "Notes cleared."));
rule(/\b(?:take|make|add|write|save|create)\b (?:me )?(?:a |another )?(?:quick )?note(?: that| saying| to self)?[: ,]*(.+)$|\bnote (?:down |that )(.+)$|\bremember that (.+)$/, (m) =>
  act("note", `add:${(m[1] || m[2] || m[3]).trim()}`, "Noted.")
);
rule(/\b(read|show|what('?s| are| is)|list)\b.*\bnotes?\b/, () => ({ info: "notes" }));

// searching
rule(/\bsearch (?:on )?youtube for (.+)$|\byoutube search (.+)$|^play (.+) on youtube$/, (m) =>
  act("search", `youtube:${m[1] || m[2] || m[3]}`, "Searching YouTube.")
);
rule(/^(?:search(?: the web| google| online)?(?: for)?|google|look up|bing)\s+(.+)$/, (m) => act("search", m[1], `Searching for ${m[1]}.`));

// full system report (before "run ..." so "run diagnostics" isn't read as opening an app)
rule(/\b(system|pc|laptop|computer) (status|report|health|diagnostics?)\b|\bhow('?s| is) (my |the )?(pc|computer|laptop|system)\b|\b(run|do) (a )?(diagnostics?|system check)\b|\bstatus( report)?$/, () => ({ info: "status" }));

// opening and closing things
rule(/^(?:open|launch|start|run|go to|show me|bring up)\s+(?:the |my |up )?(.+?)(?: app| application| website| site| folder| window)?$/, (m) => {
  const target = m[1].replace(/ dot /g, ".").trim();
  if (APP_NAMES[target]) return act("launch", APP_NAMES[target], `Opening ${target}.`);
  if (FOLDER_NAMES[target]) return act("folder", FOLDER_NAMES[target], `Opening ${target}.`);
  if (SITE_NAMES.includes(target)) return act("website", target, `Opening ${target}.`);
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|org|net|io|dev|app|ai|co|edu|gov|pk|uk|in)(\/\S*)?$/.test(target)) {
    return act("website", target, `Opening ${target}.`);
  }
  return { say: `I don't know how to open ${target} yet.` };
});
rule(/^(?:close|quit|exit|kill|terminate)\s+(?:the |my )?(.+?)(?: app| window| program)?$/, (m) => {
  const exe = CLOSE_NAMES[m[1].trim()];
  return exe ? act("close", exe, `Closing ${m[1]}.`) : { say: `I don't know how to close ${m[1]} yet.` };
});

// housekeeping
rule(/\bempty (the )?(recycle bin|trash|bin)\b/, () => act("recyclebin", "empty", "Recycle bin emptied."));

// questions about the PC
rule(/\b(what|tell me)\b.*\b(time)\b|\btime is it\b|^(the )?time$/, () => ({ info: "time" }));
rule(/\b(what|tell me)\b.*\b(date|day)\b|\btoday'?s date\b|^(the )?date$/, () => ({ info: "date" }));
rule(/\bbattery\b/, () => ({ info: "battery" }));
rule(/\b(cpu|processor)\b/, () => ({ info: "cpu" }));
rule(/\b(ram|memory)\b.*\b(using|used|usage|left|free|available|how much)\b|\bhow much (ram|memory)\b/, () => ({ info: "memory" }));
rule(/\b(disk|storage|hard drive|drive space)\b/, () => ({ info: "disk" }));
rule(/\b(using|eating|taking|hogging)\b.*\b(memory|ram|cpu)\b|\b(heaviest|biggest|top) (program|app|process)\b/, () => ({ info: "top" }));
rule(/\bwifi\b|\binternet\b|\bnetwork\b|\bam i (online|connected)\b/, () => ({ info: "network" }));
rule(/\b(uptime|how long)\b.*\b(on|running|up)\b/, () => ({ info: "uptime" }));

// small talk
rule(/\b(what can you do|help|what are your (abilities|features|commands)|how do i use you)\b/, () => ({ info: "help" }));
rule(/\b(who are you|what are you|your name)\b/, () => ({ say: "I'm Jarvis, your personal assistant for this laptop. I can open apps, control sound and brightness, take screenshots, set timers and report on your system." }));
rule(/\b(thank you|thanks|cheers|well done|good job)\b/, () => ({ info: "thanks" }));
rule(/\bjoke\b/, () => ({ info: "joke" }));
rule(/^(hello|hi|hey|good (morning|afternoon|evening)|are you there|you there|wake up|jarvis)$/, () => ({ info: "greeting" }));
rule(/\b(goodbye|good night|see you|bye)\b/, () => ({ say: "Goodbye. I'll be here when you need me." }));

// Names the person made up themselves: their routines and shortcuts.
function matchCustom(text, { routines = [], shortcuts = [] } = {}) {
  const said = text.match(/^(?:start|run|begin|activate|enable|turn on|switch on|open|launch|go to|show me|bring up)\s+(.+)$/)?.[1];
  // "open my bank" must also find a shortcut that is really called "My Bank"
  const means = (name) => said === name || said?.replace(/^(?:the|my) /, "") === name;
  for (const routine of routines) {
    const name = clean(routine.name);
    if (name && (text === name || means(name) || means(`${name} routine`))) {
      return act("routine", routine.id, `${routine.name} is on.`);
    }
  }
  for (const item of shortcuts) {
    const name = clean(item.name);
    if (name && means(name)) return act("shortcut", item.id, `Opening ${item.name}.`);
  }
  return null;
}

// "open chrome new window of <profile>", "open <profile> profile chrome" ...
// The profile names come from Chrome itself (custom.chromeProfiles).
function matchChrome(text, { chromeProfiles = [] } = {}) {
  if (!/^(?:open|launch|start|run|bring up|show me|switch to|go to)\b/.test(text)) return null;
  if (!/\b(?:chrome|profile)\b/.test(text)) return null;
  const profile = findProfile(text, chromeProfiles);
  const fresh = wantsNewWindow(text);
  if (!profile && /\bprofile\b/.test(text) && chromeProfiles.length) {
    return { say: `I can't find that Chrome profile. You have ${chromeProfiles.map((p) => p.name).join(", ")}.` };
  }
  if (!profile && !(fresh && /\bchrome\b/.test(text))) return null;
  const value = `${profile ? profile.name : ""}${fresh ? "|new" : ""}`;
  return act("chrome", value, `Opening ${fresh ? "a new Chrome window" : "Chrome"}${profile ? ` with the ${profile.name} profile` : ""}.`);
}

function matchOne(text, custom) {
  const own = matchCustom(text, custom);
  if (own) return own;
  const chrome = matchChrome(text, custom);
  if (chrome) return chrome;
  for (const { re, build } of RULES) {
    const m = text.match(re);
    if (m) return build(m);
  }
  return null;
}

// The main entry: returns { steps } or null when no rule understood the sentence.
// `custom` is { routines, shortcuts, chromeProfiles }, so their names can be said too.
function plan(raw, custom) {
  const text = clean(raw);
  if (!text) return /jarvis/i.test(String(raw)) ? { steps: [{ info: "greeting" }] } : null;

  const own = matchCustom(text, custom); // first, as a name may contain "and"
  if (own) return { steps: [own] };

  // Then try "do this, and then that". Every part must be a real command,
  // so "search for bread and open source" is not wrongly cut in two.
  const parts = text.split(/\s+(?:and then|then|and|also|after that)\s+/).filter(Boolean);
  if (parts.length > 1) {
    const steps = parts.map((part) => matchOne(part, custom));
    if (steps.every((s) => s && !s.say)) return { steps };
  }

  const whole = matchOne(text, custom);
  return whole ? { steps: [whole] } : null;
}

module.exports = { plan, clean, parseDuration, humanizeSeconds, normalizeNumbers, APP_NAMES, SITE_NAMES, FOLDER_NAMES, CLOSE_NAMES };
