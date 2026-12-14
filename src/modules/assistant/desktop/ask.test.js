const test = require("node:test");
const assert = require("node:assert/strict");
const { question } = require("./ask");

const names = { routine: () => "Work mode", shortcut: () => "My Bank" };
const message = (type, value) => question(type, value, names)?.message ?? null;

test("asks before a task, in plain words", () => {
  assert.equal(message("launch", "vscode"), "Open VS Code?");
  assert.equal(message("volume", "40"), "Set the volume to 40%?");
  assert.equal(message("brightness", "-20"), "Turn the brightness down?");
  assert.equal(message("routine", "work"), "Start “Work mode”?");
  assert.equal(message("shortcut", "s-1"), "Open “My Bank”?");
  assert.equal(message("timer", "300"), "Start a timer for 5 minutes?");
  assert.equal(message("search", "youtube:Urdu news"), "Search YouTube for “Urdu news”?");
  assert.equal(message("radio", "wifi:off"), "Turn Wi-Fi off?");
  assert.equal(message("power", "lock"), "Lock the laptop?");
});

test("shows the note or reminder text", () => {
  assert.equal(question("note", "add:Buy milk").detail, "Buy milk");
  assert.equal(question("timer", "600:call mom").detail, "call mom");
});

test("does not ask twice for actions with their own warning", () => {
  for (const [type, value] of [
    ["power", "shutdown"], ["power", "restart"], ["power", "sleep"], ["schedule", "shutdown:60"],
    ["close", "chrome.exe"], ["recyclebin", "empty"], ["note", "clear"], ["radio", "bluetooth:off"],
  ]) {
    assert.equal(message(type, value), null, `${type} ${value}`);
  }
});

test("never holds back cancelling a shutdown", () => {
  assert.equal(message("power", "cancel"), null);
});
