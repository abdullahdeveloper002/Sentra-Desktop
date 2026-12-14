// Windows housekeeping: show the desktop, empty the Recycle Bin.

const { powershell, ok, fail } = require("../../../shared/desktop/shell");

async function showDesktop() {
  try {
    await powershell("(New-Object -ComObject Shell.Application).ToggleDesktop()");
    return ok();
  } catch (err) {
    return fail(err.message);
  }
}

const recycleBin = ({ confirm }) =>
  async function emptyRecycleBin() {
    if (!(await confirm("Empty the Recycle Bin?", "The files in it are deleted for good."))) return fail("Cancelled");
    try {
      await powershell("Clear-RecycleBin -Force -ErrorAction SilentlyContinue; exit 0");
      return ok();
    } catch (err) {
      return fail(err.message);
    }
  };

module.exports = { showDesktop, recycleBin };
