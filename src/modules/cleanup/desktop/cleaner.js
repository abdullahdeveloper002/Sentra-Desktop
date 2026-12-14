// Measures and removes old temporary files. Plain Node, so it can be tested.
//
// Two safety rules:
//   1. links and junctions are never followed or touched
//   2. only files made and last changed over a day ago go, so running programs keep theirs

const fs = require("node:fs");
const path = require("node:path");

const DAY = 24 * 60 * 60 * 1000;

// refuse anything that doesn't look like a temporary folder deep inside a drive
function safeRoot(root) {
  const full = path.resolve(String(root));
  const parts = full.split(path.sep).filter(Boolean);
  return parts.length >= 3 && /^te?mp$/i.test(path.basename(full));
}

async function walk(dir, limit, remove, total) {
  let entries;
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    const full = path.join(dir, entry.name);
    try {
      const info = await fs.promises.lstat(full);
      if (info.isSymbolicLink()) continue;
      if (info.isDirectory()) {
        await walk(full, limit, remove, total);
        // remove the folder too when it is old and now empty
        if (remove && info.mtimeMs < limit) await fs.promises.rmdir(full).catch(() => {});
      } else if (Math.max(info.mtimeMs, info.birthtimeMs) < limit) {
        if (remove) await fs.promises.unlink(full);
        total.files += 1;
        total.bytes += info.size;
      }
    } catch {
      total.skipped += 1; // in use, or not ours to delete
    }
  }
}

async function run(root, remove, now = Date.now()) {
  const total = { files: 0, bytes: 0, skipped: 0 };
  if (!safeRoot(root)) return total;
  await walk(path.resolve(root), now - DAY, remove, total);
  return total;
}

module.exports = {
  safeRoot,
  scan: (root, now) => run(root, false, now),
  clean: (root, now) => run(root, true, now),
};
