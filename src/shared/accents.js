// The accent colours a person can choose in Settings → This app → Appearance.
// The colours themselves live in base.css (one block per id); `light` and `dark`
// here are only for the little round samples. Plain file, so tests can read it.

const ACCENTS = [
  { id: "green", name: "Green", light: "#2c8a58", dark: "#35a16c" },
  { id: "teal", name: "Teal", light: "#0f7a80", dark: "#2aa7af" },
  { id: "blue", name: "Blue", light: "#2f6bd9", dark: "#4a8bf0" },
  { id: "violet", name: "Violet", light: "#6a58d6", dark: "#8a7bea" },
  { id: "rose", name: "Rose", light: "#c93a72", dark: "#e8689a" },
  { id: "orange", name: "Orange", light: "#b4580a", dark: "#e08a3c" },
  { id: "graphite", name: "Graphite", light: "#4a5361", dark: "#a0a9b8" },
];

const DEFAULT_ACCENT = "green";
const isAccent = (id) => ACCENTS.some((a) => a.id === id);

module.exports = { ACCENTS, DEFAULT_ACCENT, isAccent };
