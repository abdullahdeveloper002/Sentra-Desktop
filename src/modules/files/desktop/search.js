// Looks for files by name. Plain Node, so it can be tested on its own.

const fs = require("node:fs");
const path = require("node:path");

// big folders nobody means when they say "find my CV"
const SKIP = new Set(["node_modules", "appdata", "venv", "__pycache__", "dist", "build", "out"]);

const plain = (text) => String(text).toLowerCase().replace(/[_\-.]+/g, " ").replace(/\s+/g, " ").trim();

async function findFiles(roots, query, { maxResults = 100, maxDepth = 6, budgetMs = 8000 } = {}) {
  const words = plain(query).split(" ").filter(Boolean);
  if (!words.length) return { results: [], partial: false };

  const started = Date.now();
  const queue = roots.map((dir) => ({ dir, depth: 0 })); // nearest folders first
  const results = [];
  let partial = false;

  for (let next = 0; next < queue.length; next++) {
    if (results.length >= maxResults || Date.now() - started > budgetMs) {
      partial = true;
      break;
    }
    const { dir, depth } = queue[next];
    let entries;
    try {
      entries = await fs.promises.readdir(dir, { withFileTypes: true });
    } catch {
      continue; // not allowed to look in there
    }
    for (const entry of entries) {
      if (entry.name.startsWith(".") || entry.name.startsWith("$") || entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (depth < maxDepth && !SKIP.has(entry.name.toLowerCase())) queue.push({ dir: full, depth: depth + 1 });
      } else if (entry.isFile()) {
        const name = plain(entry.name);
        if (!words.every((w) => name.includes(w))) continue;
        try {
          const info = await fs.promises.stat(full);
          results.push({ path: full, name: entry.name, bytes: info.size, time: info.mtimeMs });
        } catch {
          // gone again
        }
        if (results.length >= maxResults) break;
      }
    }
  }

  results.sort((a, b) => b.time - a.time);
  return { results, partial };
}

module.exports = { findFiles };
