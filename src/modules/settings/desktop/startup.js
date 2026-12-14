// "Start with Windows" is an ordinary shortcut in the Startup folder, so the
// person can see it and delete it like any other file.

const { app, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const startupFolder = () =>
  path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs", "Startup");

function createStartup({ folder = startupFolder } = {}) {
  const file = () => path.join(folder(), "PC Control Center.lnk");

  return {
    enabled: () => fs.existsSync(file()),
    set(on) {
      if (!on) {
        fs.rmSync(file(), { force: true });
        return true;
      }
      return shell.writeShortcutLink(file(), {
        target: process.execPath,
        // a built installer starts itself; during development Electron needs the folder
        args: app.isPackaged ? "--hidden" : `"${app.getAppPath()}" --hidden`,
        cwd: app.getAppPath(),
        description: "PC Control Center",
      });
    },
  };
}

module.exports = { createStartup };
