// Lock, sleep, restart and shut down. Risky ones show a confirm popup first.

const { run, ok, fail } = require("../../../shared/desktop/shell");

const POWER = {
  lock: { ask: null, cmd: ["rundll32.exe", ["user32.dll,LockWorkStation"]] },
  sleep: { ask: "Put the PC to sleep?", cmd: ["rundll32.exe", ["powrprof.dll,SetSuspendState", "0,1,0"]] },
  restart: { ask: "Restart the PC in 10 seconds?", cmd: ["shutdown", ["/r", "/t", "10"]] },
  shutdown: { ask: "Shut down the PC in 10 seconds?", cmd: ["shutdown", ["/s", "/t", "10"]] },
  cancel: { ask: null, cmd: ["shutdown", ["/a"]] },
};

// does it without asking: only for a shut down the person already scheduled
async function powerNow(action) {
  if (!Object.hasOwn(POWER, action)) return fail("Unknown power action");
  try {
    await run(...POWER[action].cmd);
    return ok();
  } catch (err) {
    // `shutdown /a` fails when nothing is scheduled — that is fine to tell the user.
    return fail(action === "cancel" ? "No shutdown is scheduled" : err.message);
  }
}

const makePower = ({ confirm }) =>
  async function power(action) {
    if (!Object.hasOwn(POWER, action)) return fail("Unknown power action");
    const item = POWER[action];
    if (item.ask && !(await confirm(item.ask, "Save your work first."))) return fail("Cancelled");
    return powerNow(action);
  };

module.exports = makePower;
module.exports.powerNow = powerNow;
