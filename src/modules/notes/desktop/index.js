// Notes module: short notes saved in the app's own data folder.

const { randomUUID } = require("node:crypto");
const { ok, fail } = require("../../../shared/desktop/shell");
const { userStore } = require("../../../shared/desktop/store");

const clean = (text) => String(text ?? "").trim().slice(0, 2000);

module.exports = function notesModule({ confirm, emit }) {
  const store = userStore("notes.json", []);

  // oldest first; notes saved by earlier versions get an id here
  function all() {
    const data = store.read();
    if (!Array.isArray(data)) return [];
    return data.map((n, i) => ({ id: n.id ?? `${n.at}-${i}`, text: n.text, at: n.at }));
  }

  function save(notes) {
    store.write(notes);
    emit({ type: "changed", what: "notes" });
  }

  function add(text) {
    if (!clean(text)) return fail("The note was empty");
    save([...all(), { id: randomUUID(), text: clean(text), at: new Date().toISOString() }]);
    return ok();
  }

  function update(id, text) {
    if (!clean(text)) return fail("The note was empty");
    save(all().map((n) => (n.id === id ? { ...n, text: clean(text) } : n)));
    return ok();
  }

  function remove(id) {
    const note = all().find((n) => n.id === id);
    if (!note) return fail("That note is already gone");
    save(all().filter((n) => n.id !== id));
    return ok({ note });
  }

  // "Undo" after a delete
  function restore(note) {
    if (!note || !clean(note.text) || all().some((n) => n.id === note.id)) return fail("Couldn't bring it back");
    const back = { id: String(note.id), text: clean(note.text), at: String(note.at) };
    save([...all(), back].sort((a, b) => a.at.localeCompare(b.at)));
    return ok();
  }

  async function clearAll() {
    if (!(await confirm("Delete all of your notes?", "This cannot be undone."))) return fail("Cancelled");
    save([]);
    return ok();
  }

  return {
    api: { all, add, clear: clearAll },
    handlers: {
      "pc:notes:list": all,
      "pc:notes:add": add,
      "pc:notes:update": update,
      "pc:notes:remove": remove,
      "pc:notes:restore": restore,
    },
  };
};
