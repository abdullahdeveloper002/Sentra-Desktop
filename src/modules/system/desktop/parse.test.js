const test = require("node:test");
const assert = require("node:assert/strict");
const { parsePlans, parseTimeout, parseRadios, startupName } = require("./parse");
const links = require("../links.json");

test("power plans", () => {
  const text = "Existing Power Schemes (* Active)\r\n---\r\nPower Scheme GUID: 381b4222-f694-41f0-9685-ff5bb260df2e  (Balanced) *\r\n" +
    "Power Scheme GUID: a1841308-3541-4fab-bc81-f71556f20b4a  (Power saver)\r\n";
  assert.deepEqual(parsePlans(text).map((p) => [p.name, p.active]), [["Balanced", true], ["Power saver", false]]);
});

test("screen and sleep times are the last two numbers", () => {
  const text = "Minimum: 0x00000000\nMaximum: 0xffffffff\nCurrent AC Power Setting Index: 0x00000258\nCurrent DC Power Setting Index: 0x0000012c\n";
  assert.deepEqual(parseTimeout(text), { ac: 10, dc: 5 });
  assert.deepEqual(parseTimeout("nothing"), { ac: null, dc: null });
});

test("radios", () => {
  assert.deepEqual(parseRadios("WiFi=On\r\nBluetooth=Off\r\n"), { wifi: true, bluetooth: false });
  assert.deepEqual(parseRadios(""), { wifi: null, bluetooth: null });
});

test("every link opens a Windows settings page and has its own id", () => {
  assert.equal(new Set(links.map((l) => l.id)).size, links.length);
  for (const link of links) assert.match(link.uri, /^(ms-settings|windowsdefender):/);
});

test("startup apps get a readable name", () => {
  assert.equal(startupName({ name: "MicrosoftEdgeAutoLaunch_10DEF05C6A49B046FA06A8D1A7A6A88D", title: "Microsoft Edge" }), "Microsoft Edge");
  assert.equal(startupName({ name: "Tool_10DEF05C6A49B046FA06A8D1A7A6A88D", title: "" }), "Tool");
  assert.equal(startupName({ name: "Send to OneNote.lnk" }), "Send to OneNote");
});

