// Settings module: asking permission, starting with Windows, staying in the tray,
// spoken warnings.

const { Notification, powerMonitor } = require("electron");
const os = require("node:os");
const { ok, fail } = require("../../../shared/desktop/shell");
const { userStore } = require("../../../shared/desktop/store");
const { createStartup } = require("./startup");
const { decide } = require("./warnings");

const DEFAULTS = { askFirst: true, aiFirst: true, learn: true, keepRunning: false, listenOnStart: false, warnings: { on: true, battery: 20, memory: 90 } };

module.exports = function settingsModule({ emit, services }) {
  const store = userStore("settings.json", DEFAULTS);
  const startup = createStartup();

  function read() {
    const saved = store.read() ?? {};
    return { ...DEFAULTS, ...saved, warnings: { ...DEFAULTS.warnings, ...saved.warnings } };
  }

  const get = () => ({ ...read(), startWithWindows: startup.enabled() });

  // only these settings, only these kinds of values
  function set(patch) {
    const current = read();
    const flag = (value, old) => (typeof value === "boolean" ? value : old);
    const percent = (value, old) => (Number.isInteger(value) && value >= 5 && value <= 99 ? value : old);
    const next = {
      askFirst: flag(patch?.askFirst, current.askFirst),
      aiFirst: flag(patch?.aiFirst, current.aiFirst),
      learn: flag(patch?.learn, current.learn),
      keepRunning: flag(patch?.keepRunning, current.keepRunning),
      listenOnStart: flag(patch?.listenOnStart, current.listenOnStart),
      warnings: {
        on: flag(patch?.warnings?.on, current.warnings.on),
        battery: percent(patch?.warnings?.battery, current.warnings.battery),
        memory: percent(patch?.warnings?.memory, current.warnings.memory),
      },
    };
    if (typeof patch?.startWithWindows === "boolean") {
      if (!startup.set(patch.startWithWindows)) return fail("Windows did not allow that");
      if (patch.startWithWindows) next.keepRunning = true; // so it can wait by the clock
    }
    store.write(next);
    return ok({ settings: get() });
  }

  // Reading the battery level starts PowerShell, which is heavy. With the charger in there is
  // nothing to warn about, and on battery the level moves slowly: every 2 minutes is enough.
  let battery = null;
  let batteryAt = 0;
  async function readBattery() {
    if (!powerMonitor.isOnBatteryPower()) {
      battery = null;
      return { present: true, charging: true };
    }
    if (!battery || Date.now() - batteryAt >= 2 * 60 * 1000) {
      battery = await services.stats.getBattery();
      batteryAt = Date.now();
    }
    return battery;
  }

  // look at the battery and memory every half minute
  let state = {};
  let checking = false;
  async function check() {
    if (checking) return;
    checking = true;
    try {
      const settings = read().warnings;
      const memory = Math.round((1 - os.freemem() / os.totalmem()) * 100);
      const reading = { battery: settings.on ? await readBattery() : null, memory };
      const result = decide(state, reading, settings, Date.now());
      state = result.state;
      for (const { text, page } of result.said) {
        new Notification({ title: "Jarvis", body: text }).show();
        emit({ type: "say", text, kind: "warning", page });
      }
    } finally {
      checking = false;
    }
  }
  const watcher = setInterval(() => check().catch(() => {}), 30000);

  return {
    api: { read },
    handlers: { "pc:settings:get": get, "pc:settings:set": set },
    dispose: () => clearInterval(watcher),
  };
};
