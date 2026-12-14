// Programs module (PC side): list what is running and close a program.

const { run, ok, fail } = require("../../../shared/desktop/shell");

const PROTECTED = new Set([
  "system", "explorer.exe", "csrss.exe", "winlogon.exe", "wininit.exe", "services.exe",
  "lsass.exe", "svchost.exe", "smss.exe", "dwm.exe", "registry", "memory compression",
]);

module.exports = function programsModule({ confirm }) {
  async function list() {
    const out = await run("tasklist", ["/fo", "csv", "/nh"]);
    const byName = new Map();
    for (const line of out.trim().split(/\r?\n/)) {
      const cols = line.slice(1, -1).split('","');
      if (cols.length < 5) continue;
      const [name, , , , mem] = cols;
      const kb = parseInt(mem.replace(/[^\d]/g, ""), 10) || 0;
      const row = byName.get(name) || { name, count: 0, mb: 0 };
      row.count += 1;
      row.mb += kb / 1024;
      byName.set(name, row);
    }
    return [...byName.values()]
      .sort((a, b) => b.mb - a.mb)
      .slice(0, 40)
      .map((row) => ({ ...row, protected: PROTECTED.has(row.name.toLowerCase()) }));
  }

  async function kill(name) {
    if (typeof name !== "string" || !/^[\w.\- ]+\.exe$/i.test(name)) return fail("Invalid program name");
    if (PROTECTED.has(name.toLowerCase())) return fail(`${name} is protected by Windows`);
    if (!(await confirm(`Close every "${name}" program?`, "Unsaved work in it will be lost."))) {
      return fail("Cancelled");
    }
    try {
      await run("taskkill", ["/f", "/im", name]);
      return ok();
    } catch {
      return fail(`${name} is not running`);
    }
  }

  return {
    api: { list, kill },
    handlers: { "pc:proc:list": list, "pc:proc:kill": kill },
  };
};
