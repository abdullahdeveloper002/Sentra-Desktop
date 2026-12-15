const test = require("node:test");
const assert = require("node:assert/strict");
const { claimsDone } = require("./ai");

test("a reply that says a task is done is spotted, so it can be checked", () => {
  for (const said of ["Taking a screenshot of your screen.", "Added note: buy milk", "Reminder set for 2 minutes.", "Opening Chrome.", "I'll remind you in two minutes."]) {
    assert.equal(claimsDone(said), true, said);
  }
});

test("a normal answer is not mistaken for a claim", () => {
  for (const said of ["The capital of France is Paris.", "There is no such thing as the weather in life.", "I will think about that.", "Good morning."]) {
    assert.equal(claimsDone(said), false, said);
  }
});
