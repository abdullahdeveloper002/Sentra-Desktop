const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { ACCENTS, DEFAULT_ACCENT, isAccent } = require("../../shared/accents");

const css = fs.readFileSync(path.join(__dirname, "../../shared/styles/base.css"), "utf8");

// WCAG contrast between two #rrggbb colours
const light = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// reads "--name: light-dark(#a, #b);" out of one block of base.css
function colours(block) {
  const out = {};
  for (const [, name, a, b] of block.matchAll(/--([a-z0-9-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/gi)) out[name] = [a, b];
  return out;
}
const rootBlock = css.match(/:root \{([\s\S]*?)\n\}/)[1];
const block = (id) => css.match(new RegExp(`:root\\[data-accent="${id}"\\] \\{([\\s\\S]*?)\\}`))?.[1];

test("every accent in the list has colours in base.css (green is the default set)", () => {
  assert.equal(DEFAULT_ACCENT, "green");
  assert.ok(isAccent("blue") && !isAccent("nope") && !isAccent(null));
  for (const accent of ACCENTS) {
    if (accent.id === DEFAULT_ACCENT) continue;
    const c = colours(block(accent.id) ?? "");
    for (const key of ["brand", "brand-strong", "brand-tint", "on-brand"]) assert.ok(c[key], `${accent.id} is missing --${key}`);
    assert.deepEqual([accent.light, accent.dark], c.brand, `${accent.id}: the round sample must match the real colour`);
  }
  const ids = [...css.matchAll(/:root\[data-accent="([a-z]+)"\]/g)].map((m) => m[1]);
  assert.deepEqual(ids.sort(), ACCENTS.filter((a) => a.id !== DEFAULT_ACCENT).map((a) => a.id).sort(), "no colour set without a swatch");
});

test("text and buttons stay as readable as the green they replace, in light and dark", () => {
  const sets = { green: colours(rootBlock) };
  for (const a of ACCENTS) if (a.id !== DEFAULT_ACCENT) sets[a.id] = colours(block(a.id));
  const surface = colours(rootBlock).surface;
  const floor = Math.min(contrast(sets.green.brand[0], sets.green["on-brand"][0]), contrast(sets.green.brand[1], sets.green["on-brand"][1])) - 0.1;
  for (const [id, c] of Object.entries(sets)) {
    for (const mode of [0, 1]) {
      const name = `${id} ${mode ? "dark" : "light"}`;
      assert.ok(contrast(c.brand[mode], c["on-brand"][mode]) >= floor, `${name}: button text`);
      assert.ok(contrast(c["brand-strong"][mode], c["brand-tint"][mode]) >= 4.5, `${name}: highlighted text`);
      assert.ok(contrast(c["brand-strong"][mode], surface[mode]) >= 4.5, `${name}: accent text on a card`);
      assert.ok(contrast(c.brand[mode], surface[mode]) >= floor, `${name}: switches and lines on a card`);
    }
  }
});
