// Files module: find a file by name in your own folders.

const { app, shell } = require("electron");
const path = require("node:path");
const { ok, fail } = require("../../../shared/desktop/shell");
const { findFiles } = require("./search");

const FOLDERS = ["desktop", "documents", "downloads", "pictures", "music", "videos"];
// opening these would run them, so the app only shows where they are
const RUNNABLE = /\.(exe|msi|bat|cmd|com|ps1|vbs|js|jse|wsf|scr|reg|lnk|hta|jar|pif|cpl|msc)$/i;

module.exports = function filesModule() {
  const found = new Map(); // id -> full path; only files we found can be opened
  let nextId = 1;

  const roots = () =>
    FOLDERS.map((name) => {
      try {
        return app.getPath(name);
      } catch {
        return null;
      }
    }).filter(Boolean);

  async function search(query) {
    const { results, partial } = await findFiles(roots(), String(query ?? "").slice(0, 100));
    if (found.size > 2000) found.clear();
    const home = app.getPath("home");
    return {
      partial,
      results: results.map(({ path: full, name, bytes, time }) => {
        const id = nextId++;
        found.set(id, full);
        const dir = path.dirname(full);
        return { id, name, bytes, time, folder: dir.startsWith(home) ? dir.slice(home.length + 1) : dir, runnable: RUNNABLE.test(name) };
      }),
    };
  }

  async function open(id) {
    const file = found.get(id);
    if (!file) return fail("Search again");
    if (RUNNABLE.test(file)) return fail("That is a program. Use “Show in folder” to run it yourself.");
    const error = await shell.openPath(file);
    return error ? fail(error) : ok();
  }

  function reveal(id) {
    const file = found.get(id);
    if (!file) return fail("Search again");
    shell.showItemInFolder(file);
    return ok();
  }

  return {
    api: { search },
    handlers: { "pc:files:search": search, "pc:files:open": open, "pc:files:reveal": reveal },
  };
};
