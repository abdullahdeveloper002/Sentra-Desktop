// Decides when to speak up about the battery or the memory.
// `page` is where the person can see more or do something about it.
// It warns once, and again only after things got better (and not too often).

const REPEAT = 30 * 60 * 1000;

function decide(state, reading, settings, now) {
  const next = { ...state };
  const said = [];
  if (!settings.on) return { state: {}, said };

  const { battery, memory } = reading;
  if (battery?.present) {
    const low = !battery.charging && battery.percent <= settings.battery;
    if (low && !next.batteryWarned) {
      said.push({ text: `Battery is low, ${battery.percent} percent. Please plug in the charger.`, page: "dashboard" });
      next.batteryWarned = true;
    } else if (battery.charging || battery.percent > settings.battery + 5) {
      next.batteryWarned = false;
    }
  }

  if (typeof memory === "number") {
    next.memoryHigh = memory >= settings.memory ? (next.memoryHigh ?? 0) + 1 : 0;
    // two readings in a row, so a short spike says nothing
    if (next.memoryHigh >= 2 && now - (next.memoryAt ?? 0) >= REPEAT) {
      said.push({ text: `Memory is almost full, ${memory} percent. Closing a few programs would help.`, page: "programs" });
      next.memoryAt = now;
    }
  }

  return { state: next, said };
}

module.exports = { decide };
