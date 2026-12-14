// System module (PC side): the everyday Windows settings of this laptop.
// Everything here is something the signed-in person may change without being
// an administrator. The rest opens the matching page of Windows Settings.

const { shell } = require("electron");
const path = require("node:path");
const { run, ok, fail } = require("../../../shared/desktop/shell");
const { parsePlans, parseTimeout, parseRadios, startupName } = require("./parse");
const LINKS = require("../links.json");

const MINUTES = [0, 1, 2, 3, 5, 10, 15, 20, 30, 45, 60, 120, 180, 240, 300];
const TIMEOUTS = {
  screenAc: "monitor-timeout-ac", screenDc: "monitor-timeout-dc",
  sleepAc: "standby-timeout-ac", sleepDc: "standby-timeout-dc",
};
const LOOK = ["dark", "extensions", "hidden"];

const script = (file, args = [], env) =>
  run("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", path.join(__dirname, file), ...args],
    env && { env: { ...process.env, ...env } });

// every handler answers { ok, ... } instead of throwing
const safely = (task) => async (...args) => {
  try {
    return await task(...args);
  } catch {
    return fail("Windows did not allow that");
  }
};

module.exports = function systemModule({ confirm, services }) {
  const startup = new Map(); // id -> entry, from the last list

  const connections = safely(async () => {
    const [radios, network] = await Promise.all([script("radios.ps1"), services.stats.getNetwork()]);
    return ok({ ...parseRadios(radios), network });
  });

  const setRadio = safely(async (kind, on) => {
    if (kind !== "wifi" && kind !== "bluetooth") return fail("Unknown radio");
    if (kind === "bluetooth" && !on && !(await confirm("Turn Bluetooth off?", "A Bluetooth mouse or keyboard will stop working."))) {
      return fail("Cancelled");
    }
    const answer = (await script("radios.ps1", ["-Kind", kind, "-State", on ? "on" : "off"])).trim();
    if (answer === "NoRadio") return fail(`This laptop has no ${kind === "wifi" ? "Wi-Fi" : "Bluetooth"}`);
    return answer === "Allowed" ? ok() : fail("Windows did not allow that");
  });

  const look = safely(async () => ok(JSON.parse(await script("look.ps1"))));

  const setLook = safely(async (name, on) => {
    if (!LOOK.includes(name)) return fail("Unknown option");
    await script("look.ps1", ["-Name", name, "-Value", on ? "1" : "0"]);
    return ok();
  });

  const power = safely(async () => {
    const query = (group, setting) => run("powercfg", ["/query", "SCHEME_CURRENT", group, setting]).catch(() => "");
    const [list, screen, sleep] = await Promise.all([
      run("powercfg", ["/list"]),
      query("SUB_VIDEO", "VIDEOIDLE"),
      query("SUB_SLEEP", "STANDBYIDLE"),
    ]);
    const s = parseTimeout(screen);
    const z = parseTimeout(sleep);
    return ok({ plans: parsePlans(list), screenAc: s.ac, screenDc: s.dc, sleepAc: z.ac, sleepDc: z.dc });
  });

  const setPlan = safely(async (id) => {
    if (!parsePlans(await run("powercfg", ["/list"])).some((p) => p.id === id)) return fail("Unknown power plan");
    await run("powercfg", ["/setactive", id]);
    return ok();
  });

  const setIdle = safely(async (which, minutes) => {
    if (!Object.hasOwn(TIMEOUTS, which) || !MINUTES.includes(minutes)) return fail("Not a valid time");
    await run("powercfg", ["/change", TIMEOUTS[which], String(minutes)]);
    return ok();
  });

  const startupList = safely(async () => {
    const items = JSON.parse(await script("startup-apps.ps1"));
    startup.clear();
    return ok({
      items: items.map((item) => {
        const id = `${item.source}:${item.name}`;
        startup.set(id, item);
        return {
          id,
          name: startupName(item),
          file: item.file || item.name,
          command: item.command,
          enabled: item.enabled,
          editable: item.source !== "all",
        };
      }),
    });
  });

  // only an app we listed ourselves can be switched
  const setStartup = safely(async (id, on) => {
    const item = startup.get(id);
    if (!item || item.source === "all") return fail("That one can't be changed here");
    await script("startup-apps.ps1", ["-Enabled", on ? "1" : "0"], { PCC_SOURCE: item.source, PCC_NAME: item.name });
    return ok();
  });

  const open = safely(async (id) => {
    const link = LINKS.find((l) => l.id === id);
    if (!link) return fail("Unknown settings page");
    await shell.openExternal(link.uri);
    return ok();
  });

  return {
    api: { setRadio, setDark: (on) => setLook("dark", on) },
    handlers: {
      "pc:system:connections": connections,
      "pc:system:radio": setRadio,
      "pc:system:look": look,
      "pc:system:look:set": setLook,
      "pc:system:power": power,
      "pc:system:plan": setPlan,
      "pc:system:timeout": setIdle,
      "pc:system:startup": startupList,
      "pc:system:startup:set": setStartup,
      "pc:system:open": open,
    },
  };
};
