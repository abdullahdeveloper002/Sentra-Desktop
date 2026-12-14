const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { findFiles } = require("./search");

test("finds files by every word, skips hidden and huge folders", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pcc-find-"));
  for (const file of ["My_CV-2026.pdf", "work/cv final.docx", "notes.txt", "node_modules/cv.js", ".git/cv"]) {
    const full = path.join(root, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, "x");
  }
  const names = async (q) => (await findFiles([root], q)).results.map((r) => r.name).sort();
  assert.deepEqual(await names("cv"), ["My_CV-2026.pdf", "cv final.docx"].sort());
  assert.deepEqual(await names("my cv"), ["My_CV-2026.pdf"]);
  assert.deepEqual(await names("banana"), []);
  assert.deepEqual(await names("   "), []);
  fs.rmSync(root, { recursive: true, force: true });
});
