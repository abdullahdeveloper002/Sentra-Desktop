// Screenshot module: saves the screen to Pictures\Jarvis Screenshots,
// and shows, opens and deletes what is saved there.

const { app, screen, shell, desktopCapturer, nativeImage } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { ok, fail } = require("../../../shared/desktop/shell");

const SHOWN = 60; // newest ones shown in the app

module.exports = function screenshotModule({ emit, awayFromScreen, outOfPicture }) {
  const folder = () => path.join(app.getPath("pictures"), "Jarvis Screenshots");
  const thumbs = new Map(); // "name:time" -> small picture

  // only a plain .png name inside our own folder is accepted
  function fileFor(name) {
    if (typeof name !== "string" || path.basename(name) !== name || !/\.png$/i.test(name)) return null;
    const file = path.join(folder(), name);
    return fs.existsSync(file) ? file : null;
  }

  async function capture() {
    const display = screen.getPrimaryDisplay();
    const size = {
      width: Math.round(display.size.width * display.scaleFactor),
      height: Math.round(display.size.height * display.scaleFactor),
    };
    const sources = await outOfPicture(() => desktopCapturer.getSources({ types: ["screen"], thumbnailSize: size }));
    const source = sources.find((s) => s.display_id === String(display.id)) || sources[0];
    if (!source) return fail("No screen to capture");
    fs.mkdirSync(folder(), { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const file = path.join(folder(), `screenshot-${stamp}.png`);
    fs.writeFileSync(file, source.thumbnail.toPNG());
    emit({ type: "changed", what: "screenshots" });
    return ok({ file });
  }

  async function thumbnail(file, key) {
    if (!thumbs.has(key)) {
      let image;
      try {
        image = await nativeImage.createThumbnailFromPath(file, { width: 480, height: 300 });
      } catch {
        image = nativeImage.createFromPath(file).resize({ width: 480 });
      }
      thumbs.set(key, image.toDataURL());
    }
    return thumbs.get(key);
  }

  async function list() {
    let names = [];
    try {
      names = (await fs.promises.readdir(folder())).filter((n) => /\.png$/i.test(n));
    } catch {
      // nothing saved yet
    }
    const files = [];
    for (const name of names) {
      try {
        const info = await fs.promises.stat(path.join(folder(), name));
        files.push({ name, time: info.mtimeMs, bytes: info.size });
      } catch {
        // removed while we were looking
      }
    }
    files.sort((a, b) => b.time - a.time);
    const items = [];
    for (const f of files.slice(0, SHOWN)) {
      items.push({ ...f, thumb: await thumbnail(path.join(folder(), f.name), `${f.name}:${f.time}`) });
    }
    return { total: files.length, items };
  }

  function preview(name) {
    const file = fileFor(name);
    if (!file) return null;
    const image = nativeImage.createFromPath(file);
    return (image.getSize().width > 1600 ? image.resize({ width: 1600 }) : image).toDataURL();
  }

  async function open(name) {
    const file = fileFor(name);
    if (!file) return fail("That picture is gone");
    const error = await shell.openPath(file);
    return error ? fail(error) : ok();
  }

  function reveal(name) {
    const file = fileFor(name);
    if (!file) return fail("That picture is gone");
    shell.showItemInFolder(file);
    return ok();
  }

  async function remove(name) {
    const file = fileFor(name);
    if (!file) return fail("That picture is gone");
    await shell.trashItem(file); // to the Recycle Bin, so it can be brought back
    emit({ type: "changed", what: "screenshots" });
    return ok();
  }

  async function openFolder() {
    fs.mkdirSync(folder(), { recursive: true });
    const error = await shell.openPath(folder());
    return error ? fail(error) : ok();
  }

  return {
    api: { capture },
    handlers: {
      // the app gets out of the way first, so it isn't in its own screenshot
      "pc:shots:capture": () => awayFromScreen(capture),
      "pc:shots:list": list,
      "pc:shots:preview": preview,
      "pc:shots:open": open,
      "pc:shots:reveal": reveal,
      "pc:shots:remove": remove,
      "pc:shots:folder": openFolder,
    },
  };
};
