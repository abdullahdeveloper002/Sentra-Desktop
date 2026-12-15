// Chrome profiles ("Work", "Personal", ...): reading their names and picking one from a sentence.
// Plain functions only (no Electron, no system access), so they are easy to test.

// Chrome keeps the list in its "Local State" file. Only the profile NAMES are used here;
// the account details in the same file are never read out.
function parseProfiles(localState) {
  const cache = localState?.profile?.info_cache;
  if (!cache || typeof cache !== "object") return [];
  return Object.entries(cache)
    .map(([dir, info]) => ({ dir, name: String(info?.name ?? "").trim() }))
    .filter((p) => p.name && /^(Default|Profile \d+)$/.test(p.dir));
}

const words = (text) => String(text ?? "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);

// Words that are part of the sentence, not of a profile's name.
const FILLER = new Set([
  "open", "launch", "start", "run", "chrome", "google", "profile", "window", "new", "with", "from", "in", "of", "the", "my", "a",
  "an", "on", "for", "to", "switch", "go", "bring", "up", "show", "me", "browser", "account", "using", "use", "tab",
]);

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length];
}

// Which profile does the sentence mean? Exact name first; then a one-letter slip,
// because speech recognition often spells a short name a little differently.
function findProfile(text, profiles) {
  const said = words(text);
  const padded = ` ${said.join(" ")} `;
  let best = null;
  for (const profile of profiles) {
    const name = words(profile.name);
    if (!name.length) continue;
    const phrase = ` ${name.join(" ")} `;
    let score = 0;
    if (padded.includes(phrase)) score = 10 + name.join("").length;
    else if (profile.dir === "Default" && said.includes("default")) score = 5;
    else if (name.length === 1 && name[0].length >= 4) {
      if (said.some((w) => !FILLER.has(w) && w.length >= 4 && distance(w, name[0]) <= 1)) score = 3;
    }
    if (score > (best?.score ?? 0)) best = { profile, score };
  }
  return best?.profile ?? null;
}

const wantsNewWindow = (text) => /\bnew (?:chrome )?window\b|\banother window\b/.test(String(text).toLowerCase());

// "Profile Name|new" -> { name, newWindow }. The same text is what the assistant hands over.
function parseTarget(value) {
  const [name, flag] = String(value ?? "").split("|");
  return { name: name.trim(), newWindow: flag?.trim() === "new" };
}

module.exports = { parseProfiles, findProfile, wantsNewWindow, parseTarget };
