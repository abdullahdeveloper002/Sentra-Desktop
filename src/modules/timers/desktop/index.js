// Timers module: timers, reminders, and "shut down later".

const { Notification } = require("electron");
const { ok, fail } = require("../../../shared/desktop/shell");
const { humanizeSeconds } = require("../../../shared/desktop/time");
const { due } = require("./due");

const POWER_WORDS = { shutdown: "Shut down", restart: "Restart", sleep: "Sleep" };

module.exports = function timersModule({ emit, confirm, controls }) {
  const timers = new Map();
  let nextId = 1;
  let ticker = null;

  const changed = () => {
    if (timers.size && !ticker) ticker = setInterval(tick, 1000);
    if (!timers.size && ticker) {
      clearInterval(ticker);
      ticker = null;
    }
    emit({ type: "changed", what: "timers" });
  };

  function announce(text) {
    new Notification({ title: "Jarvis", body: text }).show();
    emit({ type: "say", text, kind: "timer", page: "timers" });
  }

  function tick() {
    for (const item of [...timers.values()]) {
      const state = due(item, Date.now());
      if (state === "wait") continue;
      if (state === "warn") {
        item.warned = true;
        announce(`${POWER_WORDS[item.action]} in one minute. Cancel it on the Timers page.`);
        continue;
      }
      timers.delete(item.id);
      if (state === "missed") {
        announce(`The laptop was asleep, so I did not ${POWER_WORDS[item.action].toLowerCase()} it.`);
      } else if (item.kind === "power") {
        controls.powerNow(item.action);
      } else {
        announce(item.label ? `Reminder: ${item.label}.` : `Your ${humanizeSeconds(item.seconds)} timer is up.`);
      }
      changed();
    }
  }

  function add(item) {
    const id = nextId++;
    timers.set(id, { id, ...item, endsAt: Date.now() + item.seconds * 1000 });
    changed();
    return ok();
  }

  function start(seconds, label = "") {
    if (!(seconds >= 1 && seconds <= 86400)) return fail("I need a time up to 24 hours");
    return add({ kind: "timer", seconds: Math.round(seconds), label: String(label).trim().slice(0, 120) });
  }

  async function schedule(action, seconds) {
    if (!Object.hasOwn(POWER_WORDS, action)) return fail("Unknown power action");
    if (!(seconds >= 60 && seconds <= 86400)) return fail("Choose between 1 minute and 24 hours");
    const question = `${POWER_WORDS[action]} in ${humanizeSeconds(seconds)}?`;
    if (!(await confirm(question, "Open apps will be closed then, so save your work. Keep this app running."))) {
      return fail("Cancelled");
    }
    for (const t of timers.values()) if (t.kind === "power") timers.delete(t.id); // only one at a time
    return add({ kind: "power", action, seconds: Math.round(seconds), label: POWER_WORDS[action] });
  }

  function cancel(id) {
    if (!timers.delete(id)) return fail("That timer is already gone");
    changed();
    return ok();
  }

  function cancelWhere(match) {
    let count = 0;
    for (const t of timers.values()) if (match(t)) count += timers.delete(t.id) ? 1 : 0;
    changed();
    return count;
  }

  const cancelAll = () => {
    cancelWhere(() => true);
    return ok();
  };
  const cancelPower = () => cancelWhere((t) => t.kind === "power");

  const list = () =>
    [...timers.values()]
      .map(({ id, kind, action, label, seconds, endsAt }) => ({ id, kind, action, label, seconds, endsAt }))
      .sort((a, b) => a.endsAt - b.endsAt);

  return {
    api: { start, schedule, cancelAll, cancelPower, list },
    handlers: {
      "pc:timers:list": list,
      "pc:timers:start": start,
      "pc:timers:schedule": schedule,
      "pc:timers:cancel": cancel,
    },
    dispose: () => clearInterval(ticker),
  };
};
