// The local AI helper. It talks to Ollama running on THIS PC (127.0.0.1) — nothing
// goes to the internet. The AI can only pick from a short list of actions, and
// every action goes through the same safe functions as the voice commands (so
// shutdown and restart still show a confirm popup).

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

const SYSTEM_PROMPT = (stats, appIds, profiles = []) => `You are Jarvis, a calm, witty, polite assistant that controls this Windows laptop.
Reply with JSON: {"reply": string, "actions": [{"type": string, "value": string}]}.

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
- website -> a domain such as "github.com"
- search -> the words to search for
- screenshot -> ""
- desktop -> show
- timer -> seconds, optionally with a label like "600:call mom", or "cancel"
- note -> "add:the note text"

Never invent other actions. If something isn't possible, say so in "reply" and leave actions empty.
Current PC status: CPU ${stats?.cpu ?? "?"}%, memory ${stats?.memPercent ?? "?"}% used, disk ${stats?.disk?.percent ?? "?"}% used.
Current time: ${new Date().toString()}.`;

const TYPES = ["power", "volume", "brightness", "media", "launch", "chrome", "folder", "website", "search", "screenshot", "desktop", "timer", "note"];

const SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string" },
    actions: {
      type: "array",
      items: {
        type: "object",
        properties: { type: { type: "string", enum: TYPES }, value: { type: "string" } },
        required: ["type", "value"],
      },
    },
  },
  required: ["reply", "actions"],
};

async function ask({ text, history, services, actions }) {
  const status = await getStatus();
  if (!status.running) return { ok: false, error: "not-running" };
  if (!status.model) return { ok: false, error: "no-model" };

  const messages = [
    { role: "system", content: SYSTEM_PROMPT(services.stats.peekStats(), services.apps.ids, services.apps.chromeProfiles()) },
    ...(Array.isArray(history) ? history.slice(-8) : []).map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: String(m.text ?? "").slice(0, 1000),
    })),
    { role: "user", content: text },
  ];

  let data;
  try {
    const res = await fetch(`${OLLAMA}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: status.model, messages, stream: false, format: SCHEMA, options: { temperature: 0.2 } }),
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

  const results = [];
  for (const action of Array.isArray(parsed.actions) ? parsed.actions.slice(0, 4) : []) {
    if (!TYPES.includes(action.type)) continue;
    const r = await actions.perform(action.type, action.value);
    results.push({ label: r.label, ok: r.ok, error: r.error });
  }
  const refused = results.length > 0 && results.every((r) => r.error === "Cancelled");
  return { ok: true, reply: refused ? "Okay, cancelled." : String(parsed.reply || "Done."), results };
}

module.exports = { getStatus, ask };
