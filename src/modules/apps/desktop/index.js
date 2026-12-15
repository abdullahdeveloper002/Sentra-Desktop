// Apps module (PC side): open programs, folders, websites and web searches.

const { app, shell } = require("electron");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { run, ok, fail } = require("../../../shared/desktop/shell");
const makeShortcuts = require("./shortcuts");
const { parseProfiles, parseTarget } = require("./chrome");

const APPS = {
  notepad: "notepad.exe", calculator: "calc.exe", explorer: "explorer.exe", terminal: "wt.exe",
  taskmanager: "taskmgr.exe", settings: "ms-settings:", paint: "mspaint.exe", snipping: "ms-screenclip:",
  chrome: "chrome", edge: "msedge", vscode: "code", word: "winword", excel: "excel", powerpoint: "powerpnt",
  camera: "microsoft.windows.camera:", clock: "ms-clock:", store: "ms-windows-store:", controlpanel: "control.exe",
};

const FOLDERS = ["downloads", "documents", "desktop", "pictures", "music", "videos"];

const SITES = {
  youtube: "https://www.youtube.com", google: "https://www.google.com", gmail: "https://mail.google.com",
  github: "https://github.com", whatsapp: "https://web.whatsapp.com", maps: "https://www.google.com/maps",
  drive: "https://drive.google.com", chatgpt: "https://chatgpt.com", claude: "https://claude.ai",
  facebook: "https://www.facebook.com", instagram: "https://www.instagram.com", twitter: "https://x.com",
  linkedin: "https://www.linkedin.com", netflix: "https://www.netflix.com", amazon: "https://www.amazon.com",
  wikipedia: "https://www.wikipedia.org", stackoverflow: "https://stackoverflow.com", vercel: "https://vercel.com",
};

module.exports = function appsModule({ emit }) {
  const shortcuts = makeShortcuts({ emit });

  async function launch(id) {
    if (!Object.hasOwn(APPS, id)) return fail("Unknown app");
    try {
      await run("cmd.exe", ["/c", "start", "", APPS[id]]);
      return ok();
    } catch {
      return fail(`${id} does not seem to be installed`);
    }
  }

  // ---- Chrome and its profiles ----
  const chromeFile = () =>
    [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA]
      .filter(Boolean)
      .map((base) => path.join(base, "Google", "Chrome", "Application", "chrome.exe"))
      .find((file) => fs.existsSync(file));

  let profileCache = { at: 0, list: [] };
  function chromeProfiles() {
    if (Date.now() - profileCache.at < 10000) return profileCache.list;
    let list = [];
    try {
      const file = path.join(process.env.LOCALAPPDATA || "", "Google", "Chrome", "User Data", "Local State");
      list = parseProfiles(JSON.parse(fs.readFileSync(file, "utf8")));
    } catch {
      // Chrome is not installed, or has never been opened
    }
    profileCache = { at: Date.now(), list };
    return list;
  }

  // value: "Profile name", "Profile name|new" (a new window) or "|new" (no profile)
  async function openChrome(value) {
    const { name, newWindow } = parseTarget(value);
    const exe = chromeFile();
    if (!exe) return fail("Chrome does not seem to be installed");
    let profile = null;
    if (name) {
      // only a profile that is really in Chrome's own list can be opened
      profile = chromeProfiles().find((p) => p.name.toLowerCase() === name.toLowerCase() || p.dir.toLowerCase() === name.toLowerCase());
      if (!profile) return fail(`I can't find a Chrome profile called ${name}`);
    }
    // "start" shows the window in front, like double-clicking Chrome. The folder name is
    // only ever "Default" or "Profile <number>" (see parseProfiles), so quoting it is safe.
    const line = ["/c", "start", '""', `"${exe}"`];
    if (profile) line.push(`--profile-directory="${profile.dir}"`);
    if (newWindow) line.push("--new-window");
    try {
      const child = spawn("cmd.exe", line, { detached: true, stdio: "ignore", windowsHide: true, windowsVerbatimArguments: true });
      child.on("error", () => {});
      child.unref();
      return ok({ profile: profile?.name });
    } catch {
      return fail("Chrome could not be opened");
    }
  }

  async function openFolder(name) {
    if (!FOLDERS.includes(name)) return fail("Unknown folder");
    const error = await shell.openPath(app.getPath(name));
    return error ? fail(error) : ok();
  }

  // a known site name ("youtube") or a domain ("github.com"); only https is ever opened
  async function openWebsite(name) {
    const address = String(name).replace(/^https?:\/\//, "");
    const url = Object.hasOwn(SITES, name)
      ? SITES[name]
      : /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[^\s]*)?$/.test(address)
        ? `https://${address}`
        : null;
    if (!url) return fail("That isn't a web address");
    await shell.openExternal(url);
    return ok();
  }

  async function search(words, onYouTube = false) {
    const query = encodeURIComponent(String(words).slice(0, 200));
    await shell.openExternal(
      onYouTube ? `https://www.youtube.com/results?search_query=${query}` : `https://www.google.com/search?q=${query}`
    );
    return ok();
  }

  return {
    api: {
      launch, openFolder, openWebsite, search, ids: Object.keys(APPS), chromeProfiles, openChrome,
      shortcuts: shortcuts.list, openShortcut: shortcuts.open,
    },
    handlers: { "pc:launch": launch, ...shortcuts.handlers },
  };
};
