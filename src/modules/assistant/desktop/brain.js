// Decides what to do with one sentence (typed or spoken):
//   1. the offline rules in rules.js (instant, no AI needed)
//   2. otherwise the local AI in Ollama, if it is installed
//   3. otherwise say that it didn't understand

const rules = require("./rules");
const ai = require("./ai");

const ACK = ["Right away.", "On it.", "Done.", "Certainly.", "Consider it done."];
const ack = () => ACK[Math.floor(Math.random() * ACK.length)];

async function runPlan(steps, actions) {
  const replies = [];
  const results = [];
  let silence = false;

  for (const step of steps) {
    if (step.control === "quiet") {
      silence = true;
    } else if (step.say) {
      replies.push(step.say);
    } else if (step.info) {
      replies.push(await actions.info(step.info));
    } else if (step.action) {
      const result = await actions.perform(step.action.type, step.action.value);
      results.push({ label: result.label, ok: result.ok, error: result.error });
      if (result.ok) replies.push(result.reply || step.reply || ack());
      else if (result.error === "Cancelled") replies.push("Okay, cancelled.");
      else replies.push(`Sorry, that didn't work. ${result.error}.`);
    }
  }
  return { ok: true, reply: replies.join(" "), results, silence };
}

async function handle({ text, history, services, actions }) {
  const said = String(text || "").slice(0, 1000);
  const plan = rules.plan(said, {
    routines: services.routines.list(),
    shortcuts: services.apps.shortcuts(),
    chromeProfiles: services.apps.chromeProfiles(),
  });
  if (plan) return { ...(await runPlan(plan.steps, actions)), source: "rules" };

  const answer = await ai.ask({ text: said, history, services, actions });
  if (answer.ok) return { ...answer, source: "ai" };

  return {
    ok: true,
    source: "rules",
    results: [],
    reply:
      answer.error === "failed"
        ? "My AI brain had a problem answering that."
        : "I don't know how to do that yet. Ask me what I can do, or install Ollama so I can handle anything you say.",
  };
}

module.exports = { handle };
