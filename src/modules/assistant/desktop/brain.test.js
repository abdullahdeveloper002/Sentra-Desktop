const test = require("node:test");
const assert = require("node:assert/strict");

// the AI is replaced by a fake one, so these tests need no Ollama
const aiPath = require.resolve("./ai");
let aiAnswer = { ok: false, error: "not-running" };
let aiCalls = [];
require.cache[aiPath] = {
  id: aiPath, filename: aiPath, loaded: true,
  exports: { ask: async (args) => (aiCalls.push(args.text), aiAnswer), getStatus: async () => ({}), warm: async () => true },
};
const { handle } = require("./brain");

function setup(settings = {}) {
  aiCalls = [];
  const done = [];
  const services = {
    settings: { read: () => ({ aiFirst: true, learn: true, ...settings }) },
    routines: { list: () => [] },
    apps: { shortcuts: () => [], chromeProfiles: () => [] },
  };
  const actions = {
    perform: async (type, value) => (done.push(`${type}:${value}`), { label: type, ok: true }),
    info: async (kind) => `info ${kind}`,
  };
  return { done, run: (text) => handle({ text, history: [], services, actions, memory: null }) };
}

test("plain questions about the PC are answered at once, without the AI", async () => {
  const { run } = setup();
  const r = await run("what time is it");
  assert.equal(r.source, "rules");
  assert.equal(r.reply, "info time");
  assert.deepEqual(aiCalls, []);
});

test("a task goes to the AI first, and its answer is used", async () => {
  aiAnswer = { ok: true, reply: "On it.", results: [{ label: "Timer", ok: true }] };
  const { run, done } = setup();
  const r = await run("open notepad");
  assert.equal(r.source, "ai");
  assert.deepEqual(aiCalls, ["open notepad"]);
  assert.deepEqual(done, []); // the fake AI did the work, the rules did not repeat it
});

test("a sentence the AI did before is marked as learned", async () => {
  aiAnswer = { ok: true, learned: true, reply: "Done.", results: [{ label: "x", ok: true }] };
  assert.equal((await setup().run("study time")).source, "learned");
});

test("when the AI only talks but the rules know the task, the rules do it", async () => {
  aiAnswer = { ok: true, reply: "Sure, opening it!", results: [] };
  const { run, done } = setup();
  const r = await run("open notepad");
  assert.equal(r.source, "rules");
  assert.deepEqual(done, ["launch:notepad"]);
});

test("when the AI only talks and the rules know nothing, you get the AI's words", async () => {
  aiAnswer = { ok: true, reply: "Paris.", results: [] };
  const r = await setup().run("what is the capital of France");
  assert.equal(r.reply, "Paris.");
  assert.equal(r.source, "ai");
});

test("when the AI is off, the rules still work, and unknown things get a clear answer", async () => {
  aiAnswer = { ok: false, error: "not-running" };
  const { run, done } = setup();
  assert.equal((await run("open notepad")).source, "rules");
  assert.deepEqual(done, ["launch:notepad"]);
  assert.match((await run("sing me a song about tea")).reply, /don't know how/);
  aiAnswer = { ok: false, error: "failed" };
  assert.match((await run("sing me a song about tea")).reply, /problem/);
});

test("with 'AI first' turned off the rules go first and the AI is not asked for what they know", async () => {
  aiAnswer = { ok: true, reply: "AI", results: [{ label: "x", ok: true }] };
  const { run, done } = setup({ aiFirst: false });
  const r = await run("open notepad");
  assert.equal(r.source, "rules");
  assert.deepEqual(aiCalls, []);
  assert.deepEqual(done, ["launch:notepad"]);
  assert.equal((await run("what is the capital of France")).source, "ai"); // not known to the rules
});
