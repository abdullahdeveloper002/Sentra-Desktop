// Decides what to do with one sentence (typed or spoken):
//   1. plain questions about the PC and "stop talking" are answered at once (rules.js)
//   2. otherwise the local AI in Ollama reads it (and learns from your answers, see learned.js)
//   3. if the AI is off or does nothing, the offline rules in rules.js
//   4. otherwise say that it didn't understand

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

const NOT_UNDERSTOOD = {
  failed: "My AI brain had a problem answering that.",
  other: "I don't know how to do that yet. Ask me what I can do, or install Ollama so I can handle anything you say.",
};

// Settings "Understand with AI first" (on by default): the local AI reads the sentence
// first, learns from your Yes / Cancel answers, and the fixed rules are the backup for
// when the AI is off, fails, or does nothing for a sentence the rules know.
// When it is off, the rules go first, as before.
async function handle({ text, history, services, actions, memory }) {
  const said = String(text || "").slice(0, 1000);
  const settings = services.settings.read();
  const plan = rules.plan(said, {
    routines: services.routines.list(),
    shortcuts: services.apps.shortcuts(),
    chromeProfiles: services.apps.chromeProfiles(),
  });
  const viaRules = async () => ({ ...(await runPlan(plan.steps, actions)), source: "rules" });

  // "stop talking" and plain questions about the PC ("what time is it", "battery?") are not
  // something to understand: they read an exact number, so they are answered at once
  const justAnswers = plan?.steps.every((step) => step.control || step.info);
  if (plan && (settings.aiFirst === false || justAnswers)) return viaRules();

  const answer = await ai.ask({ text: said, history, services, actions, memory, learn: settings.learn !== false });
  if (answer.ok) {
    const didNothing = answer.results.length === 0 && !answer.informed;
    const rulesKnowIt = plan?.steps.some((step) => step.action); // the AI only talked, the rules can really do it
    if (!(didNothing && rulesKnowIt)) return { ...answer, source: answer.learned ? "learned" : "ai" };
  }
  if (plan) return viaRules();

  return { ok: true, source: "rules", results: [], reply: answer.error === "failed" ? NOT_UNDERSTOOD.failed : NOT_UNDERSTOOD.other };
}

module.exports = { handle };
