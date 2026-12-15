const test = require("node:test");
const assert = require("node:assert/strict");
const { createMemory, normalize, similarity } = require("./learned");

function memory(max) {
  let data = [];
  let time = 1000;
  const store = { read: () => structuredClone(data), write: (d) => (data = structuredClone(d)) };
  return createMemory({ store, max, now: () => ++time });
}

const chrome = [{ type: "chrome", value: "Work|new" }];
const music = [{ type: "launch", value: "spotify" }];

test("words that change nothing are ignored", () => {
  assert.equal(normalize("Jarvis, could you please open my Study stuff?"), "open study stuff");
  assert.equal(similarity("open my study stuff", "Open study stuff please"), 1);
  assert.equal(similarity("open chrome", "turn the volume up"), 0);
});

test("a task you said Yes to is remembered and found again for a similar sentence", () => {
  const m = memory();
  m.learn("open my study stuff", chrome);
  assert.deepEqual(m.similar("please open study stuff now").map((e) => e.actions), [chrome]);
  assert.deepEqual(m.similar("play some music"), []);
});

test("the same sentence approved twice is done at once, once is not enough", () => {
  const m = memory();
  m.learn("study time", chrome);
  assert.equal(m.reflex("study time"), null);
  m.learn("Study time!", chrome);
  assert.deepEqual(m.reflex("study time"), chrome);
  assert.equal(m.list().length, 1);
});

test("a Cancel after that stops the quick answer, a new Yes brings it back", () => {
  const m = memory();
  m.learn("study time", chrome);
  m.learn("study time", chrome);
  m.reject("study time", music);
  assert.deepEqual(m.reflex("study time"), chrome); // another task was refused, not this one
  m.reject("study time", chrome); // Yes, Yes, then Cancel: less sure, so the AI decides again
  assert.equal(m.reflex("study time"), null);
  assert.equal(m.similar("study time").length, 1);
  assert.equal(m.refused("study time").length, 1); // only the music was refused
  m.learn("study time", chrome);
  assert.deepEqual(m.reflex("study time"), chrome);
});

test("a Cancel for something you approved only once makes Jarvis forget it", () => {
  const m = memory();
  m.learn("open spotify", music);
  assert.equal(m.reject("open spotify", music), true);
  assert.equal(m.list().length, 0);
});

test("a Cancel is kept as 'not wanted' and a later Yes removes it", () => {
  const m = memory();
  m.reject("open the game", [{ type: "launch", value: "steam" }]);
  assert.equal(m.refused("open game").length, 1);
  m.learn("open the game", [{ type: "launch", value: "steam" }]);
  assert.equal(m.refused("open game").length, 0);
});

test("risky tasks and broken input are never saved", () => {
  const m = memory();
  assert.equal(m.learn("turn it off", [{ type: "power", value: "shutdown" }]), false);
  assert.equal(m.learn("later", [{ type: "schedule", value: "shutdown:600" }]), false);
  assert.equal(m.learn("", music), false);
  assert.equal(m.learn("hello", []), false);
  assert.equal(m.learn("hello", [{ type: "launch" }]), false);
  assert.equal(m.list().length, 0);
});

test("forgetting one, undoing it, and forgetting everything", () => {
  const m = memory();
  m.learn("open my study stuff", chrome);
  m.learn("play music", music);
  const [first] = m.list();
  const gone = m.remove(first.id);
  assert.equal(m.list().length, 1);
  assert.equal(m.remove("nope"), null);
  assert.equal(m.restore(gone), true);
  assert.equal(m.list().length, 2);
  assert.equal(m.restore({ id: "x", said: "hack", actions: [{ type: "power", value: "shutdown" }] }), false);
  assert.equal(m.clear().length, 2);
  assert.equal(m.list().length, 0);
});

test("when it is full, what was used least goes first", () => {
  const m = memory(3);
  m.learn("one thing", music);
  m.learn("one thing", music);
  m.learn("two thing", chrome);
  m.learn("three thing", [{ type: "launch", value: "notepad" }]);
  m.learn("four thing", [{ type: "launch", value: "paint" }]);
  const said = m.list().map((e) => e.said);
  assert.equal(said.length, 3);
  assert.ok(said.includes("one thing"));
});
