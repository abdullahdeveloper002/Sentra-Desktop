const test = require("node:test");
const assert = require("node:assert/strict");
const { decide } = require("./warnings");

const settings = { on: true, battery: 20, memory: 90 };
const low = { present: true, percent: 15, charging: false };

test("battery warns once, then again after charging", () => {
  let r = decide({}, { battery: low }, settings, 0);
  assert.equal(r.said.length, 1);
  assert.equal(r.said[0].page, "dashboard");
  r = decide(r.state, { battery: low }, settings, 30000);
  assert.equal(r.said.length, 0);
  r = decide(r.state, { battery: { ...low, charging: true } }, settings, 60000);
  r = decide(r.state, { battery: low }, settings, 90000);
  assert.equal(r.said.length, 1);
});

test("memory needs two high readings and waits half an hour to repeat", () => {
  let r = decide({}, { memory: 95 }, settings, 10_000_000);
  assert.equal(r.said.length, 0);
  r = decide(r.state, { memory: 95 }, settings, 10_030_000);
  assert.equal(r.said.length, 1);
  assert.equal(r.said[0].page, "programs");
  r = decide(r.state, { memory: 95 }, settings, 10_060_000);
  assert.equal(r.said.length, 0);
  r = decide(r.state, { memory: 95 }, settings, 10_030_000 + 31 * 60 * 1000);
  assert.equal(r.said.length, 1);
});

test("switched off says nothing", () => {
  assert.equal(decide({}, { battery: low, memory: 99 }, { ...settings, on: false }, 0).said.length, 0);
});
