// The app window: how it is created, what it loads, and its title bar and confirm box.
//
// In development it shows the live Next.js site (http://localhost:4851).
// In the built app it shows the exported files in /out through a private
// "app://" address, so the site works without any server.

const { BrowserWindow, protocol, net, nativeTheme } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const DEV = process.env.ELECTRON_DEV === "1";
const DEV_URL = "http://localhost:4851";
const OUT_DIR = path.join(__dirname, "..", "out");

let win;
let quitting = false; // "Quit" was chosen, so closing really closes
let mini = null; // the small Jarvis, see mini.js

// must run before the app is ready
function registerAppScheme() {
  protocol.registerSchemesAsPrivileged([
    { scheme: "app", privileges: { standard: true, secure: true, supportFetch: true } },
  ]);
}

function registerAppProtocol() {
  if (DEV) return;
  protocol.handle("app", (request) => {
    const { pathname } = new URL(request.url);
    let rel = decodeURIComponent(pathname);
    if (rel.endsWith("/")) rel += "index.html";
    let full = path.normalize(path.join(OUT_DIR, rel));
    if (!full.startsWith(OUT_DIR)) return new Response("Not allowed", { status: 403 });
    if (!fs.existsSync(full) && fs.existsSync(full + ".html")) full += ".html";
    return net.fetch(pathToFileURL(full).toString());
  });
}

// What our windows have in common: only our own pages, the safe bridge, nothing else.
function openWindow(page, options) {
  const opened = new BrowserWindow({
    icon: path.join(__dirname, "..", "build", "icon.png"),
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#161618" : "#f6f8f7",
    show: false,
    ...options,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      autoplayPolicy: "no-user-gesture-required", // so Jarvis can speak without a click
      backgroundThrottling: false, // keep answering while minimised
    },
  });
  opened.removeMenu();
  // a window may never open other windows or leave our own site
  opened.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  opened.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("app://") && !url.startsWith(DEV_URL)) event.preventDefault();
  });
  opened.loadURL(`${DEV ? DEV_URL : "app://local"}/${page}`);
  return opened;
}

// hidden: start by the clock only. stayInTray: hide instead of closing.
function createWindow({ hidden = false, stayInTray = () => false } = {}) {
  const dark = nativeTheme.shouldUseDarkColors;
  // Smaller than the screen: a window that doesn't fit opens maximized, and a
  // maximized window can't be resized by its edges.
  const { screen } = require("electron"); // only usable once the app is ready
  const area = screen.getPrimaryDisplay().workAreaSize;
  const width = Math.min(1180, Math.round(area.width * 0.88));
  const height = Math.min(760, Math.round(area.height * 0.88));
  win = openWindow("", {
    width,
    height,
    minWidth: Math.min(640, width),
    minHeight: Math.min(440, height),
    title: "Sentra Desktop",
    // no Windows title bar: the app's own top bar holds the window buttons
    titleBarStyle: "hidden",
    titleBarOverlay: { color: dark ? "#1e1e20" : "#ffffff", symbolColor: dark ? "#ececee" : "#111a15", height: 47 },
  });
  const { webContents } = win;
  // a question nobody can see any more counts as "no"
  webContents.on("did-start-loading", () => cancelConfirms(webContents));
  webContents.on("render-process-gone", () => cancelConfirms(webContents));
  win.on("closed", () => {
    cancelConfirms();
    mini?.destroy(); // nothing to talk to any more
  });
  // tell the page when nobody can see it (it keeps running, so it can't notice by itself)
  for (const name of ["minimize", "hide"]) win.on(name, () => emit({ type: "window", visible: false }));
  for (const name of ["restore", "show"]) win.on(name, () => emit({ type: "window", visible: true }));
  if (!hidden) win.once("ready-to-show", () => win.show());
  win.on("close", (event) => {
    if (quitting || !stayInTray()) return;
    event.preventDefault();
    cancelConfirms(webContents);
    win.hide();
  });
}

// Anything risky is asked first, in a box the window draws. Only an explicit
// "yes" from our own window counts; closing, reloading or a minute of silence is "no".
const questions = new Map();
let nextQuestion = 0;

// tone "ask" is an everyday question; without it the box looks like a warning
function confirm(message, detail, tone) {
  if (!win || win.isDestroyed()) return Promise.resolve(false);
  // ask where the person is: in the small Jarvis when that is open and the app is not in use
  const small = mini?.isOpen() && !win.isFocused();
  if (small) mini.show();
  else focusWindow();
  const target = small ? mini.contents() : win.webContents;
  const id = ++nextQuestion;
  return new Promise((resolve) => {
    const timer = setTimeout(expire, 60000);
    function answer(yes) {
      clearTimeout(timer);
      questions.delete(id);
      resolve(yes);
    }
    function expire() {
      if (!target.isDestroyed()) target.send("pc:event", { type: "confirm-expired", id });
      answer(false);
    }
    questions.set(id, { answer, expire, target });
    target.send("pc:event", { type: "confirm", id, message, detail, tone });
  });
}

// only the window that was asked may answer
function answerConfirm(event, id, yes) {
  const question = questions.get(id);
  if (question && event.sender === question.target) question.answer(yes === true);
}

// `target`: only the questions asked in that window
function cancelConfirms(target) {
  for (const question of [...questions.values()]) if (!target || question.target === target) question.expire();
}

const useMini = (small) => {
  mini = small;
};

// Recolours the minimize / maximize / close buttons when the theme changes.
function setTitleBar(colors) {
  const isColor = (c) => typeof c === "string" && /^(#[0-9a-f]{6}|rgba?\([\d., ]+\))$/i.test(c);
  if (!win || win.isDestroyed() || !isColor(colors?.color) || !isColor(colors?.symbolColor)) return;
  win.setTitleBarOverlay({ color: colors.color, symbolColor: colors.symbolColor, height: 47 });
}

// Sends a message to the window (what was heard, a timer alert, the hotkey).
function emit(event) {
  if (win && !win.isDestroyed()) win.webContents.send("pc:event", event);
}

function focusWindow() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

const setQuitting = () => {
  quitting = true;
};

// Gets our window out of the way (for a screenshot), then brings it back.
async function awayFromScreen(task) {
  const visible = win && !win.isDestroyed() && win.isVisible() && !win.isMinimized();
  if (visible) {
    win.minimize();
    await new Promise((resolve) => setTimeout(resolve, 450));
  }
  try {
    return await task();
  } finally {
    if (visible) focusWindow();
  }
}

module.exports = {
  createWindow, registerAppScheme, registerAppProtocol, setQuitting, awayFromScreen,
  confirm, answerConfirm, cancelConfirms, setTitleBar, emit, focusWindow, openWindow, useMini,
};
