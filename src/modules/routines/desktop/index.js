// Routines module: several things with one click or one sentence ("work mode").

const { randomUUID } = require("node:crypto");
const { ok, fail } = require("../../../shared/desktop/shell");
const { userStore } = require("../../../shared/desktop/store");

const STARTER = [{ id: "work", name: "Work mode", open: ["vscode", "chrome"], volume: 30, brightness: null }];

const level = (value, min) =>
  value === null || value === undefined ? null : Math.min(100, Math.max(min, Math.round(Number(value)) || min));

module.exports = function routinesModule({ emit, services }) {
  const { apps, controls } = services;
  const store = userStore("routines.json", STARTER);
  const removed = new Map();

  const list = () => {
    const data = store.read();
    return Array.isArray(data) ? data : [];
  };

  function write(items) {
    store.write(items);
    emit({ type: "changed", what: "routines" });
  }

  // only apps and shortcuts that exist can be part of a routine
  const known = (id) => apps.ids.includes(id) || apps.shortcuts().some((s) => s.id === id);

  function save(input) {
    const items = list();
    const old = items.find((r) => r.id === input?.id);
    const name = String(input?.name ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (!name) return fail("Give the routine a name");
    if (items.some((r) => r.id !== old?.id && r.name.toLowerCase() === name.toLowerCase())) {
      return fail("You already have a routine with that name");
    }
    const routine = {
      id: old?.id ?? `r-${randomUUID()}`,
      name,
      open: (Array.isArray(input.open) ? input.open : []).filter(known).slice(0, 10),
      volume: level(input.volume, 0),
      brightness: level(input.brightness, 5),
    };
    if (!routine.open.length && routine.volume === null && routine.brightness === null) {
      return fail("Add at least one step");
    }
    write(old ? items.map((r) => (r.id === old.id ? routine : r)) : [...items, routine]);
    return ok();
  }

  function remove(id) {
    const routine = list().find((r) => r.id === id);
    if (!routine) return fail("Already removed");
    removed.set(id, routine);
    write(list().filter((r) => r.id !== id));
    return ok();
  }

  function restore(id) {
    const routine = removed.get(id);
    if (!routine) return fail("Couldn't bring it back");
    removed.delete(id);
    write([...list(), routine]);
    return ok();
  }

  async function run(id) {
    const routine = list().find((r) => r.id === id);
    if (!routine) return fail("That routine was removed");
    const failed = [];
    const attempt = async (label, step) => {
      try {
        const result = await step();
        if (!result.ok) failed.push(label);
      } catch {
        failed.push(label);
      }
    };
    for (const item of routine.open) {
      const shortcut = apps.shortcuts().find((s) => s.id === item);
      await attempt(shortcut?.name ?? item, () => (shortcut ? apps.openShortcut(item) : apps.launch(item)));
    }
    if (routine.volume !== null) await attempt("volume", () => controls.volume(String(routine.volume)));
    if (routine.brightness !== null) await attempt("brightness", () => controls.setBrightness(routine.brightness));
    return ok({ name: routine.name, failed });
  }

  return {
    api: { list, run },
    handlers: {
      "pc:routines:list": list,
      "pc:routines:save": save,
      "pc:routines:remove": remove,
      "pc:routines:restore": restore,
      "pc:routines:run": run,
    },
  };
};
