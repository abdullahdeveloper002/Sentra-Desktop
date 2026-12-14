// What should happen to a running timer right now? Kept apart so it can be tested.

const LATE_LIMIT = 5 * 60 * 1000; // a shut down this overdue is not carried out

function due(item, now) {
  if (now >= item.endsAt) {
    // if the laptop was asleep, don't surprise the person by shutting down later
    return item.kind === "power" && now - item.endsAt > LATE_LIMIT ? "missed" : "fire";
  }
  if (item.kind === "power" && !item.warned && item.seconds > 90 && item.endsAt - now <= 60000) return "warn";
  return "wait";
}

module.exports = { due };
