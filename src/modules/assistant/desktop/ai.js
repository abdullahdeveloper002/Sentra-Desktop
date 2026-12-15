// The local AI helper. It talks to Ollama running on THIS PC (127.0.0.1) — nothing
// goes to the internet. The AI can only pick from a short list of actions, and
// every action goes through the same safe functions as the voice commands (so
// shutdown and restart still show a confirm popup).

const { CLOSE_NAMES } = require("./rules");

const OLLAMA = "http://127.0.0.1:11434";
const PREFERRED = ["llama3.2", "qwen2.5", "llama3.1", "qwen3", "gemma3", "mistral", "phi4"];

async function getStatus() {
  try {
    const res = await fetch(`${OLLAMA}/api/tags`, { signal: AbortSignal.timeout(2000) });
    const data = await res.json();
    const names = (data.models || []).map((m) => m.name).filter((n) => !/embed/i.test(n));
    const model = PREFERRED.map((p) => names.find((n) => n.startsWith(p))).find(Boolean) || names[0] || null;
    return { running: true, model, models: names };
  } catch {
    return { running: false, model: null, models: [] };
  }
}

const INFO = ["time", "date", "battery", "network", "top", "timers", "notes", "cpu", "memory", "disk", "uptime", "status"];

const SYSTEM_PROMPT = ({ appIds, profiles = [], routines = [], shortcuts = [], closeNames = [] }) => `You are Jarvis, a calm, witty, polite assistant that controls this Windows laptop.
Reply with JSON: {"actions": [{"type": string, "value": string}], "reply": string}.

"reply" is spoken aloud: one to three short sentences, no lists, no markdown, no emojis.
"actions" is what to do now. Use an empty list if the user is only chatting or asking a question.

Allowed actions (type -> value):
- power -> lock | sleep | restart | shutdown | cancel   (restart/shutdown/sleep ONLY if clearly asked)
- volume -> up | down | mute | unmute | a number 0-100
- brightness -> a number 5-100, or "+20" / "-20"
- media -> playpause | next | previous
- launch -> ${appIds.join(" | ")}
- chrome -> the name of a Chrome profile (${profiles.map((p) => p.name).join(" | ") || "none found"}), then "|new" for a new window, e.g. "Work|new"; or just "|new"
- folder -> downloads | documents | desktop | pictures | music | videos
- website -> a domain such as "github.com" (use this for "go to ...")
- search -> the words to search for, or "youtube:the words" to search YouTube
- screenshot -> ""
- desktop -> show
- timer -> seconds, optionally with a label like "600:call mom", or "cancel"
- note -> "add:the note text"
- info -> ${INFO.join(" | ")}   (to read out real numbers about this PC; never guess numbers yourself)
- find -> words of a file name to look for
- radio -> wifi:on | wifi:off | bluetooth:on | bluetooth:off
- dark -> on | off   (Windows dark mode)
- close -> ${closeNames.join(" | ")}
- schedule -> sleep:SECONDS | restart:SECONDS | shutdown:SECONDS   (later, only if the user gave a time)
- routine -> ${routines.map((r) => r.name).join(" | ") || "none saved"}   (a saved group of tasks, e.g. "start work mode")
- shortcut -> ${shortcuts.map((s) => s.name).join(" | ") || "none saved"}

When the user asks you to DO something, always include the action. Never only say that you did it.
Pick the action that fits what the user most likely means, using their own words.

Never invent other actions. If something isn't possible, say so in "reply" and leave actions empty.`;

// Facts that change every time go AFTER the examples, in the last message. The start of the
// prompt then stays the same, and Ollama can reuse it instead of reading it again (much faster).
function nowFacts(stats, refused) {
  const no = refused.length
    ? ` The user said NO before to: ${refused.map((e) => `"${e.said}" -> ${e.actions.map((a) => `${a.type}: ${a.value}`).join(", ")}`).join("; ")}. Do not choose those again.`
    : "";
  return `\n\n(For your information only: it is ${new Date().toString()}. CPU ${stats?.cpu ?? "?"}%, memory ${stats?.memPercent ?? "?"}% used, disk ${stats?.disk?.percent ?? "?"}% used.${no})`;
}


const TYPES = [
  "power", "volume", "brightness", "media", "launch", "chrome", "folder", "website", "search", "screenshot", "desktop", "timer", "note",
  "info", "find", "radio", "dark", "close", "schedule", "routine", "shortcut",
];

// "actions" comes first on purpose: the model writes in this order, so it decides what to
// DO before it writes what to SAY. (With "reply" first, small models say "Done" and do nothing.)
const SCHEMA = {
  type: "object",
  properties: {
    actions: {
      type: "array",
      items: {
        type: "object",
        properties: { type: { type: "string", enum: TYPES }, value: { type: "string" } },
        required: ["type", "value"],
      },
    },
    reply: { type: "string" },
  },
  required: ["actions", "reply"],
};

// A few examples of what a good answer looks like. Small models follow examples much
// better than rules. What you teach Jarvis (learned.js) is added after these.
function seedExamples(appIds, routines) {
  const app = ["notepad", "calculator", "chrome"].find((id) => appIds.includes(id)) ?? appIds[0];
  const pair = (said, actions, reply) => [
    { role: "user", content: said },
    { role: "assistant", content: JSON.stringify({ actions, reply }) },
  ];
  return [
    ...pair("what time is it", [{ type: "info", value: "time" }], "Let me check."),
    ...pair("is my pc ok", [{ type: "info", value: "status" }], "Checking your laptop."),
    ...pair("remind me in 2 minutes to stretch", [{ type: "timer", value: "120:stretch" }], "I'll remind you in two minutes."),
    ...pair("turn the sound down a little", [{ type: "volume", value: "down" }], "Turning it down."),
    ...(app ? pair(`could you start ${app} for me`, [{ type: "launch", value: app }], `Opening ${app}.`) : []),
    ...pair("show me funny cat videos on youtube", [{ type: "search", value: "youtube:funny cat videos" }], "Searching YouTube."),
    ...pair("go to github", [{ type: "website", value: "github.com" }], "Opening GitHub."),
    ...pair("take a picture of my screen", [{ type: "screenshot", value: "" }], "Taking a screenshot."),
    ...pair("write down buy milk", [{ type: "note", value: "add:buy milk" }], "Saving that note."),
    ...pair("open the music folder", [{ type: "folder", value: "music" }], "Opening your music folder."),
    ...(routines[0] ? pair(`start ${routines[0].name.toLowerCase()}`, [{ type: "routine", value: routines[0].name }], `Starting ${routines[0].name}.`) : []),
    ...pair("what is the capital of France", [], "The capital of France is Paris."),
  ];
}

// Small models sometimes SAY they did something without choosing an action. Never let that
// pass as done: the reply must not claim something that did not happen.
const CLAIMS = /^(taking|adding|added|saving|saved|opening|setting|turning|starting|closing|searching|playing|pausing|muting|showing|reminder set|i('ll| will| have|'ve)? (set|added|saved|opened|started|turned|taken|remind))\b/i;
const claimsDone = (reply) => CLAIMS.test(String(reply).trim());

const ACK = ["Right away.", "On it.", "Done.", "Certainly."];
const KEEP = "30m"; // how long Ollama keeps the model ready after it was used

// Loads the model in the background, so the first real question is not slow.
async function warm() {
  const status = await getStatus();
  if (!status.running || !status.model) return false;
  try {
    await fetch(`${OLLAMA}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: status.model, keep_alive: KEEP }),
      signal: AbortSignal.timeout(120000),
    });
    return true;
  } catch {
    return false;
  }
}

// Does what the AI chose. Everything goes through actions.perform, so the Yes / Cancel
// question and the safety checks are the same as for a voice rule. What you answer is learned.
async function carryOut({ text, list, services, actions, memory, learn }) {
  const results = [];
  const spoken = [];
  const approved = [];
  const refused = [];
  const named = (items, name) => items.find((x) => x.name.toLowerCase() === String(name).trim().toLowerCase());

  for (const action of list.slice(0, 4)) {
    if (!action || !TYPES.includes(action.type)) continue;
    const value = String(action.value ?? "");
    if (action.type === "info") {
      if (INFO.includes(value)) spoken.push(await actions.info(value));
      continue;
    }
    let sent = value;
    if (action.type === "routine" || action.type === "shortcut") {
      const found = named(action.type === "routine" ? services.routines.list() : services.apps.shortcuts(), value);
      if (!found) continue;
      sent = found.id;
    }
    const r = await actions.perform(action.type, sent);
    results.push({ label: r.label, ok: r.ok, error: r.error });
    if (r.error === "Cancelled") refused.push({ type: action.type, value });
    else if (r.ok && r.approved) approved.push({ type: action.type, value });
  }

  if (memory && learn) {
    if (approved.length) memory.learn(text, approved);
    if (refused.length) memory.reject(text, refused);
  }
  return { results, spoken, cancelled: results.length > 0 && results.every((r) => r.error === "Cancelled") };
}

async function ask({ text, history, services, actions, memory, learn = true }) {
  // a sentence you approved twice before is done at once, without waiting for the AI
  const known = memory && learn ? memory.reflex(text) : null;
  if (known) {
    const done = await carryOut({ text, list: known, services, actions, memory, learn });
    return {
      ok: true, learned: true, informed: done.spoken.length > 0, results: done.results,
      reply: done.cancelled ? "Okay, cancelled." : done.spoken.join(" ") || ACK[Math.floor(Math.random() * ACK.length)],
    };
  }

  const status = await getStatus();
  if (!status.running) return { ok: false, error: "not-running" };
  if (!status.model) return { ok: false, error: "no-model" };

  const system = SYSTEM_PROMPT({
    appIds: services.apps.ids,
    profiles: services.apps.chromeProfiles(),
    routines: services.routines.list(),
    shortcuts: services.apps.shortcuts(),
    closeNames: Object.keys(CLOSE_NAMES),
  });
  const facts = nowFacts(services.stats.peekStats(), memory && learn ? memory.refused(text) : []);
  // what you taught it, as earlier questions and answers: the AI follows these closely
  const taught = memory && learn ? memory.similar(text).reverse() : [];
  const messages = [
    { role: "system", content: system },
    ...seedExamples(services.apps.ids, services.routines.list()),
    ...taught.flatMap((e) => [
      { role: "user", content: e.said },
      { role: "assistant", content: JSON.stringify({ reply: "Done.", actions: e.actions }) },
    ]),
    ...(Array.isArray(history) ? history.slice(-8) : []).map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: String(m.text ?? "").slice(0, 1000),
    })),
    { role: "user", content: text + facts },
  ];

  let data;
  try {
    const res = await fetch(`${OLLAMA}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: status.model, messages, stream: false, format: SCHEMA, keep_alive: KEEP, options: { temperature: 0.2 } }),
      signal: AbortSignal.timeout(180000), // the first answer can be slow while the model loads
    });
    data = await res.json();
    if (data.error) return { ok: false, error: "failed", detail: data.error };
  } catch (err) {
    return { ok: false, error: "failed", detail: err.message };
  }

  let parsed;
  try {
    parsed = JSON.parse(data.message.content);
  } catch {
    return { ok: true, reply: String(data?.message?.content || "…"), results: [] };
  }

  const done = await carryOut({ text, list: Array.isArray(parsed.actions) ? parsed.actions : [], services, actions, memory, learn });
  // real numbers from the PC are read out as they are; the AI's own words could be wrong
  const said = String(parsed.reply || "Done.");
  const empty = done.results.length === 0 && done.spoken.length === 0;
  const reply = done.cancelled
    ? "Okay, cancelled."
    : done.spoken.length
      ? done.spoken.join(" ")
      : empty && claimsDone(said)
        ? "I'm not sure how to do that. Could you say it another way?"
        : said;
  return { ok: true, reply, results: done.results, informed: done.spoken.length > 0 };
}

module.exports = { getStatus, ask, warm, claimsDone };
