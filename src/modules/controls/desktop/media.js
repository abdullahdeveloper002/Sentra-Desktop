// Play/pause, next and previous: presses the keyboard's media keys.

const { powershell, ok, fail } = require("../../../shared/desktop/shell");

const MEDIA_KEYS = { playpause: 179, next: 176, previous: 177 };

module.exports = async function media(action) {
  if (!Object.hasOwn(MEDIA_KEYS, action)) return fail("Unknown media action");
  try {
    await powershell(`(New-Object -ComObject WScript.Shell).SendKeys([char]${MEDIA_KEYS[action]})`);
    return ok();
  } catch (err) {
    return fail(err.message);
  }
};
