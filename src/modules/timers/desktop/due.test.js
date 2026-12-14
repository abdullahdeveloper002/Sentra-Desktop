const test = require("node:test");
const assert = require("node:assert/strict");
const { due } = require("./due");

const NOW = 1_000_000_000;
const item = (kind, secondsLeft, extra) => ({ kind, seconds: 600, endsAt: NOW + secondsLeft * 1000, ...extra });

test("timers fire on time", () => {
  assert.equal(due(item("timer", 30), NOW), "wait");
  assert.equal(due(item("timer", 0), NOW), "fire");
  assert.equal(due(item("timer", -3600), NOW), "fire");
});

test("a shut down warns once, and never happens long after the fact", () => {
  assert.equal(due(item("power", 60), NOW), "warn");
  assert.equal(due(item("power", 60, { warned: true }), NOW), "wait");
  assert.equal(due(item("power", 0), NOW), "fire");
  assert.equal(due(item("power", -600), NOW), "missed");
});
