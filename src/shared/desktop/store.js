// A small JSON file in the app's data folder.
// It is written to a temporary file first, so a crash can't leave half a file.

const fs = require("node:fs");
const path = require("node:path");

function jsonStore(getFile, fallback) {
  return {
    read() {
      try {
        return JSON.parse(fs.readFileSync(getFile(), "utf8"));
      } catch {
        return structuredClone(fallback);
      }
    },
    write(data) {
      const file = getFile();
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file + ".tmp", JSON.stringify(data, null, 2));
      fs.renameSync(file + ".tmp", file);
      return data;
    },
  };
}

// The usual place: <app data>/<name>. Electron is loaded only when it is needed,
// so the other helpers here can be tested with plain Node.
const userStore = (name, fallback) =>
  jsonStore(() => path.join(require("electron").app.getPath("userData"), name), fallback);

module.exports = { jsonStore, userStore };
