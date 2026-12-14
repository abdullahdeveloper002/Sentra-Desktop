// Cleanup module: old temporary files and the Recycle Bin.

const { app } = require("electron");
const { powershell, ok, fail } = require("../../../shared/desktop/shell");
const cleaner = require("./cleaner");

const BIN_SCRIPT =
  "$items = (New-Object -ComObject Shell.Application).Namespace(10).Items(); $sum = 0; " +
  "foreach ($i in $items) { $sum += $i.Size }; \"$($items.Count) $([long]$sum)\"";

async function binSize() {
  try {
    const [files, bytes] = (await powershell(BIN_SCRIPT)).trim().split(/\s+/).map(Number);
    return { files: files || 0, bytes: bytes || 0 };
  } catch {
    return { files: 0, bytes: 0 };
  }
}

module.exports = function cleanupModule({ confirm }) {
  let busy = false;

  async function scan() {
    const [temp, bin] = await Promise.all([cleaner.scan(app.getPath("temp")), binSize()]);
    return { temp, bin };
  }

  async function run(wanted) {
    const temp = wanted?.temp === true;
    const bin = wanted?.bin === true;
    if (!temp && !bin) return fail("Choose something to clean");
    if (busy) return fail("Already cleaning");

    const what = [temp && "temporary files older than a day", bin && "everything in the Recycle Bin"].filter(Boolean);
    if (!(await confirm("Delete these files for good?", `This removes ${what.join(" and ")}.`))) return fail("Cancelled");

    busy = true;
    try {
      const done = { files: 0, bytes: 0, skipped: 0 };
      if (temp) Object.assign(done, await cleaner.clean(app.getPath("temp")));
      if (bin) {
        const before = await binSize();
        await powershell("Clear-RecycleBin -Force -ErrorAction SilentlyContinue; exit 0");
        done.files += before.files;
        done.bytes += before.bytes;
      }
      return ok(done);
    } catch (err) {
      return fail(err.message);
    } finally {
      busy = false;
    }
  }

  return { api: {}, handlers: { "pc:cleanup:scan": scan, "pc:cleanup:run": run } };
};
