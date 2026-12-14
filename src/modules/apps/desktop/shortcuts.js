// Your own apps and websites on the Apps page.
//
// A program can only be added by choosing it in the Windows file picker, so the
// screen can never make the app run a path of its own invention.

const { app, dialog, shell, BrowserWindow } = require("electron");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { ok, fail } = require("../../../shared/desktop/shell");
const { userStore } = require("../../../shared/desktop/store");
const { webAddress, shortcutName } = require("./validate");

module.exports = function makeShortcuts({ emit }) {
  const store = userStore("shortcuts.json", []);
  const picked = new Set(); // programs chosen in the file picker this session
  const removed = new Map(); // kept for "Undo"

  const list = () => {
    const data = store.read();
    return Array.isArray(data) ? data : [];
  };

  function save(items) {
    store.write(items);
    emit({ type: "changed", what: "shortcuts" });
  }

  async function choose() {
    const win = BrowserWindow.getAllWindows()[0];
    const startMenu = path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs");
    const result = await dialog.showOpenDialog(win, {
      title: "Choose a program",
      defaultPath: startMenu,
      properties: ["openFile"],
      filters: [{ name: "Programs", extensions: ["exe", "lnk"] }],
    });
    if (result.canceled || !result.filePaths[0]) return null;
    const file = result.filePaths[0];
    picked.add(file);
    return { path: file, name: path.basename(file).replace(/\.(exe|lnk)$/i, "") };
  }

  function put(input) {
    const items = list();
    const old = items.find((s) => s.id === input?.id);
    const name = shortcutName(input?.name);
    if (!name) return fail("Give it a name");
    if (items.some((s) => s.id !== old?.id && s.name.toLowerCase() === name.toLowerCase())) {
      return fail("You already have one with that name");
    }

    const kind = input.kind === "app" ? "app" : "website";
    let target;
    if (kind === "website") {
      target = webAddress(input.target);
      if (!target) return fail("That doesn't look like a web address");
    } else {
      target = String(input.target ?? "");
      if (!picked.has(target) && !(old?.kind === "app" && old.target === target)) return fail("Choose the program first");
    }

    const item = { id: old?.id ?? `s-${randomUUID()}`, name, kind, target };
    save(old ? items.map((s) => (s.id === old.id ? item : s)) : [...items, item]);
    return ok({ item });
  }

  function remove(id) {
    const item = list().find((s) => s.id === id);
    if (!item) return fail("Already removed");
    removed.set(id, item);
    save(list().filter((s) => s.id !== id));
    return ok({ item });
  }

  function restore(id) {
    const item = removed.get(id);
    if (!item) return fail("Couldn't bring it back");
    removed.delete(id);
    save([...list(), item]);
    return ok();
  }

  async function open(id) {
    const item = list().find((s) => s.id === id);
    if (!item) return fail("That shortcut was removed");
    if (item.kind === "website") {
      const url = webAddress(item.target);
      if (!url) return fail("That isn't a web address");
      await shell.openExternal(url);
      return ok();
    }
    if (!fs.existsSync(item.target)) return fail(`${item.name} is no longer on this laptop`);
    const error = await shell.openPath(item.target);
    return error ? fail(error) : ok();
  }

  return {
    list,
    open,
    handlers: {
      "pc:shortcuts:list": list,
      "pc:shortcuts:choose": choose,
      "pc:shortcuts:save": put,
      "pc:shortcuts:remove": remove,
      "pc:shortcuts:restore": restore,
      "pc:shortcuts:open": open,
    },
  };
};
