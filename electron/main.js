// MAIN PROCESS — starts the app and plugs in the feature modules.
// Each module lives in src/modules/<name>/desktop and returns:
//   api       functions other modules may use
//   handlers  what the window may ask for ("pc:..." channels)
//   dispose   optional clean-up when the app closes

const { app, ipcMain, globalShortcut } = require("electron");
const {
  createWindow, registerAppScheme, registerAppProtocol,
  confirm, answerConfirm, setTitleBar, emit, focusWindow, setQuitting, awayFromScreen,
} = require("./window");
const { createTray } = require("./tray");

const dashboardModule = require("../src/modules/dashboard/desktop");
const controlsModule = require("../src/modules/controls/desktop");
const appsModule = require("../src/modules/apps/desktop");
const programsModule = require("../src/modules/programs/desktop");
const notesModule = require("../src/modules/notes/desktop");
const timersModule = require("../src/modules/timers/desktop");
const screenshotModule = require("../src/modules/screenshot/desktop");
const filesModule = require("../src/modules/files/desktop");
const cleanupModule = require("../src/modules/cleanup/desktop");
const routinesModule = require("../src/modules/routines/desktop");
const settingsModule = require("../src/modules/settings/desktop");
const systemModule = require("../src/modules/system/desktop");
const assistantModule = require("../src/modules/assistant/desktop");

registerAppScheme();
// the installed app's name in notifications and the taskbar (must match "appId" in package.json)
if (app.isPackaged) app.setAppUserModelId("com.sentra.desktop");
if (!app.requestSingleInstanceLock()) app.quit(); // only one copy at a time

const context = { confirm, emit, awayFromScreen };
const controls = controlsModule(context);
const features = {
  stats: dashboardModule(context),
  controls,
  apps: appsModule(context),
  programs: programsModule(context),
  notes: notesModule(context),
  timers: timersModule({ ...context, controls: controls.api }),
  screenshot: screenshotModule(context),
  files: filesModule(context),
  cleanup: cleanupModule(context),
};
// Some modules use what the others offer.
const services = Object.fromEntries(Object.entries(features).map(([name, m]) => [name, m.api]));
const routines = routinesModule({ ...context, services });
const settings = settingsModule({ ...context, services });
const system = systemModule({ ...context, services });
services.routines = routines.api;
services.system = system.api;
services.settings = settings.api;
const modules = [...Object.values(features), routines, settings, system, assistantModule({ ...context, services })];
let tray = null;

app.whenReady().then(() => {
  registerAppProtocol();
  for (const { handlers } of modules) {
    for (const [channel, handler] of Object.entries(handlers)) {
      ipcMain.handle(channel, (_event, ...args) => handler(...args));
    }
  }
  // the window's own two channels
  ipcMain.handle("pc:confirm:answer", answerConfirm);
  ipcMain.handle("pc:titlebar", (_event, colors) => setTitleBar(colors));
  createWindow({
    hidden: process.argv.includes("--hidden"), // how "Start with Windows" opens us
    stayInTray: () => settings.api.read().keepRunning,
  });
  tray = createTray({
    onOpen: focusWindow,
    onListen: () => emit({ type: "toggle-listen" }),
    onQuit: () => app.quit(),
  });
  // Ctrl+Alt+J turns listening on or off from anywhere in Windows.
  globalShortcut.register("Control+Alt+J", () => emit({ type: "toggle-listen" }));
});

app.on("before-quit", setQuitting);
app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  tray?.destroy();
  for (const m of modules) m.dispose?.();
});
app.on("second-instance", focusWindow);
app.on("window-all-closed", () => app.quit());
