const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { safeRoot, scan, clean } = require("./cleaner");

const DAY = 24 * 60 * 60 * 1000;
const later = () => Date.now() + 2 * DAY; // makes today's test files "old"

function fixture() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "pcc-clean-"));
  const root = path.join(base, "Temp");
  const outside = path.join(base, "keep");
  fs.mkdirSync(path.join(root, "sub"), { recursive: true });
  fs.mkdirSync(outside);
  fs.writeFileSync(path.join(root, "a.tmp"), "12345");
  fs.writeFileSync(path.join(root, "sub", "b.tmp"), "123");
  fs.writeFileSync(path.join(outside, "important.txt"), "do not delete");
  fs.symlinkSync(outside, path.join(root, "link"), "junction");
  return { base, root, outside };
}

test("only folders that look temporary are accepted", () => {
  assert.equal(safeRoot("C:\\"), false);
  assert.equal(safeRoot("C:\\Temp"), false);
  assert.equal(safeRoot("C:\\Users\\me\\Documents"), false);
  assert.equal(safeRoot("C:\\Users\\me\\AppData\\Local\\Temp"), true);
});

test("new files are left alone", async () => {
  const { base, root } = fixture();
  assert.equal((await clean(root)).files, 0);
  assert.ok(fs.existsSync(path.join(root, "a.tmp")));
  fs.rmSync(base, { recursive: true, force: true });
});

test("old files go, junctions are never followed", async () => {
  const { base, root, outside } = fixture();
  const found = await scan(root, later());
  assert.deepEqual([found.files, found.bytes], [2, 8]);
  assert.ok(fs.existsSync(path.join(root, "a.tmp")), "a scan deletes nothing");

  const done = await clean(root, later());
  assert.deepEqual([done.files, done.bytes], [2, 8]);
  assert.ok(!fs.existsSync(path.join(root, "a.tmp")));
  assert.ok(!fs.existsSync(path.join(root, "sub", "b.tmp")));
  assert.ok(fs.existsSync(path.join(outside, "important.txt")));
  assert.ok(fs.existsSync(root));
  fs.rmSync(base, { recursive: true, force: true });
});
