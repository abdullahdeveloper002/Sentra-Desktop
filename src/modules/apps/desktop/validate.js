// Checks what a person typed for their own shortcut. Plain functions, tested.

// "youtube.com" -> "https://youtube.com/", anything that isn't a web page -> null
function webAddress(input) {
  const text = String(input ?? "").trim();
  if (!text || /\s/.test(text)) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
    return url.href;
  } catch {
    return null;
  }
}

const shortcutName = (input) => String(input ?? "").replace(/\s+/g, " ").trim().slice(0, 40);

module.exports = { webAddress, shortcutName };
