// Apps module (PC side): open programs, folders, websites and web searches.

const { app, shell } = require("electron");
const { run, ok, fail } = require("../../../shared/desktop/shell");
const makeShortcuts = require("./shortcuts");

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
      launch, openFolder, openWebsite, search, ids: Object.keys(APPS),
      shortcuts: shortcuts.list, openShortcut: shortcuts.open,
    },
    handlers: { "pc:launch": launch, ...shortcuts.handlers },
  };
};
