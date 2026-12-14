// Turns raw computer values into words a person would use.

const PROGRAM_NAMES = {
  "code.exe": "VS Code",
  "chrome.exe": "Google Chrome",
  "msedge.exe": "Microsoft Edge",
  "msedgewebview2.exe": "Edge web view",
  "firefox.exe": "Firefox",
  "explorer.exe": "File Explorer",
  "svchost.exe": "Windows services",
  "msmpeng.exe": "Windows Defender",
  "dwm.exe": "Desktop window manager",
  "searchhost.exe": "Windows Search",
  "startmenuexperiencehost.exe": "Start menu",
  "claude.exe": "Claude",
  "slack.exe": "Slack",
  "ms-teams.exe": "Microsoft Teams",
  "winword.exe": "Word",
  "excel.exe": "Excel",
  "powershell.exe": "PowerShell",
  "windowsterminal.exe": "Terminal",
  "node.exe": "Node.js",
  "electron.exe": "Electron (this app)",
};

export function programName(exe) {
  return PROGRAM_NAMES[exe.toLowerCase()] ?? exe.replace(/\.exe$/i, "");
}

export function size(mb) {
  if (mb > 0 && mb < 1) return `${Math.max(1, Math.round(mb * 1024))} KB`;
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`;
}

// "Windows_NT 10.0.26200" -> "Windows 11 (build 26200)"
export function windowsName(platform = "") {
  const build = Number(platform.split(".")[2]);
  if (!build) return platform;
  return `Windows ${build >= 22000 ? 11 : 10} (build ${build})`;
}

export function uptime(hours) {
  const whole = Math.floor(hours);
  if (whole < 1) return `${Math.round(hours * 60)} min`;
  if (whole < 24) return `${whole} h`;
  return `${Math.floor(whole / 24)} d ${whole % 24} h`;
}

export function cpuName(model = "") {
  return model.replace(/\((R|TM)\)/gi, "").replace(/\bCPU\b/, "").replace(/\s+/g, " ").trim();
}

// How worried to be about a percentage that should stay low.
export function level(percent) {
  if (percent >= 93) return "danger";
  if (percent >= 85) return "warn";
  return "";
}

// a moment in words: "Today, 3:40 PM", "Yesterday, 9:05 AM", "Dec 3, 2026"
export function when(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 86400000);
  const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
