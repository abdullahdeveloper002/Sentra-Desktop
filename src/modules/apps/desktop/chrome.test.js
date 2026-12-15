const test = require("node:test");
const assert = require("node:assert/strict");
const { parseProfiles, findProfile, wantsNewWindow, parseTarget } = require("./chrome");

test("reads only profile names from Chrome's list, ignores odd entries", () => {
  const state = { profile: { info_cache: { Default: { name: "Main", user_name: "x@example.com" }, "Profile 2": { name: " Work " }, "System Profile": { name: "Hidden" }, "Profile 3": {} } } };
  assert.deepEqual(parseProfiles(state), [{ dir: "Default", name: "Main" }, { dir: "Profile 2", name: "Work" }]);
  assert.deepEqual(parseProfiles({}), []);
  assert.deepEqual(parseProfiles(null), []);
});

test("finds the profile a sentence means", () => {
  const list = [{ dir: "Default", name: "Main" }, { dir: "Profile 1", name: "Work" }, { dir: "Profile 2", name: "Sara Khan" }];
  assert.equal(findProfile("open chrome with work", list).dir, "Profile 1");
  assert.equal(findProfile("open sara khan in chrome", list).dir, "Profile 2");
  assert.equal(findProfile("open the wrk profile", list), null, "too short to guess");
  assert.equal(findProfile("open chrome", list), null);
  assert.equal(findProfile("open chrome", []), null);
});

test("new window and the target text", () => {
  assert.equal(wantsNewWindow("open a new chrome window"), true);
  assert.equal(wantsNewWindow("open chrome"), false);
  assert.deepEqual(parseTarget("Work|new"), { name: "Work", newWindow: true });
  assert.deepEqual(parseTarget("|new"), { name: "", newWindow: true });
  assert.deepEqual(parseTarget("Work"), { name: "Work", newWindow: false });
});
