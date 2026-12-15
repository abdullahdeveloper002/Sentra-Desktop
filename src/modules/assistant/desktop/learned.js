// What Jarvis has learned from you. Every time you say Yes to a task the AI chose, the
// sentence and the task are saved here. Every Cancel is saved too, as "not wanted".
// Later, the most similar sentences are shown to the AI, so it gets your words right.
// A sentence you have approved twice is done at once, without waiting for the AI.
//
// Plain functions and a store passed in (no Electron), so it is easy to test.
// Nothing here leaves the PC.

const { randomUUID } = require("node:crypto");

// Words that change nothing about what is wanted.
const SKIP = new Set(["a", "an", "the", "please", "jarvis", "hey", "can", "could", "you", "would", "will", "me", "my", "to", "for", "now", "just", "and"]);

// These are never learned: they could do harm if the AI matched them by mistake.
const NEVER = new Set(["power", "schedule", "close", "radio"]);

const MAX_SENTENCE = 200;
const MAX_ACTIONS = 4;

function words(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9+\- ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w && !SKIP.has(w))
    .map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w));
}

const normalize = (text) => words(text).join(" ");

function similarity(a, b) {
  const x = new Set(words(a));
  const y = new Set(words(b));
  if (!x.size || !y.size) return 0;
  let both = 0;
  for (const w of x) if (y.has(w)) both++;
  return both / (x.size + y.size - both);
}

const signature = (actions) => actions.map((a) => `${a.type}:${String(a.value).toLowerCase()}`).join("|");

// keep only well-formed, harmless actions
function clean(actions) {
  const list = (Array.isArray(actions) ? actions : [])
    .filter((a) => a && typeof a.type === "string" && typeof a.value === "string" && !NEVER.has(a.type))
    .slice(0, MAX_ACTIONS)
    .map((a) => ({ type: a.type, value: a.value.slice(0, 200) }));
  return list;
}

function createMemory({ store, max = 200, now = Date.now }) {
  const read = () => {
    const data = store.read();
    return Array.isArray(data) ? data.filter((e) => e && typeof e.id === "string" && typeof e.said === "string" && Array.isArray(e.actions)) : [];
  };

  function save(items) {
    // when it is full, forget what was used least and is oldest
    const kept = items.length > max ? [...items].sort((a, b) => b.count - a.count || b.at - a.at).slice(0, max) : items;
    store.write(kept);
  }

  function add(text, actions, no) {
    const said = String(text ?? "").trim().slice(0, MAX_SENTENCE);
    const norm = normalize(said);
    const list = clean(actions);
    if (!norm || !list.length) return false;
    const sig = signature(list);
    let items = read();
    if (!no) items = items.filter((e) => !(e.no && e.norm === norm && signature(e.actions) === sig)); // you changed your mind
    else {
      // you said Yes to this before: a Cancel makes Jarvis less sure, and at zero it forgets it
      const yes = items.find((e) => !e.no && e.norm === norm && signature(e.actions) === sig);
      if (yes) {
        yes.count -= 1;
        save(yes.count > 0 ? items : items.filter((e) => e !== yes));
        return true;
      }
    }
    const same = items.find((e) => e.norm === norm && Boolean(e.no) === no && signature(e.actions) === sig);
    if (same) {
      same.count += 1;
      same.at = now();
    } else {
      items.push({ id: randomUUID(), said, norm, actions: list, count: 1, no, at: now() });
    }
    save(items);
    return true;
  }

  return {
    learn: (text, actions) => add(text, actions, false),
    reject: (text, actions) => add(text, actions, true),

    // the sentences you approved that look most like this one
    similar(text, n = 4) {
      return read()
        .filter((e) => !e.no)
        .map((e) => ({ e, score: similarity(text, e.said) }))
        .filter((x) => x.score >= 0.4)
        .sort((a, b) => b.score - a.score || b.e.count - a.e.count)
        .slice(0, n)
        .map((x) => x.e);
    },

    // what you refused for sentences like this one
    refused(text, n = 3) {
      return read()
        .filter((e) => e.no)
        .map((e) => ({ e, score: similarity(text, e.said) }))
        .filter((x) => x.score >= 0.6)
        .sort((a, b) => b.score - a.score)
        .slice(0, n)
        .map((x) => x.e);
    },

    // the very same sentence, approved at least twice, with nothing refused after
    reflex(text) {
      const norm = normalize(text);
      if (!norm) return null;
      const items = read().filter((e) => e.norm === norm);
      const yes = items.filter((e) => !e.no).sort((a, b) => b.count - a.count)[0];
      if (!yes || yes.count < 2) return null;
      const sig = signature(yes.actions);
      const refusedLater = items.some((e) => e.no && e.at > yes.at && signature(e.actions) === sig);
      return refusedLater ? null : yes.actions;
    },

    list: () => read().sort((a, b) => b.at - a.at),
    remove(id) {
      const items = read();
      const next = items.filter((e) => e.id !== id);
      if (next.length === items.length) return null;
      store.write(next);
      return items.find((e) => e.id === id);
    },
    restore(entry) {
      if (!entry || typeof entry.id !== "string") return false;
      const items = read();
      if (items.some((e) => e.id === entry.id)) return true;
      const actions = clean(entry.actions);
      if (!actions.length) return false;
      const said = String(entry.said ?? "").slice(0, MAX_SENTENCE);
      items.push({
        id: entry.id, said, norm: normalize(said), actions,
        count: Number.isInteger(entry.count) && entry.count > 0 ? entry.count : 1,
        no: entry.no === true, at: Number.isFinite(entry.at) ? entry.at : now(),
      });
      save(items);
      return true;
    },
    clear() {
      const old = read();
      store.write([]);
      return old;
    },
  };
}

module.exports = { createMemory, normalize, similarity, signature, NEVER };
