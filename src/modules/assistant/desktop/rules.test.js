const test = require("node:test");
const assert = require("node:assert/strict");
const { plan, parseDuration, humanizeSeconds, clean } = require("./rules");

// Shows one step in a short readable form: "volume:40", "info:time", "say", ...
function show(step) {
  if (step.action) return `${step.action.type}:${step.action.value}`;
  if (step.info) return `info:${step.info}`;
  if (step.control) return `control:${step.control}`;
  return "say";
}
const run = (text) => plan(text)?.steps.map(show).join(" + ") ?? null;

const CASES = [
  // power
  ["Jarvis, lock the screen", "power:lock"],
  ["lock my laptop", "power:lock"],
  ["go to sleep", "power:sleep"],
  ["put the computer to sleep", "power:sleep"],
  ["restart the PC", "power:restart"],
  ["shut down", "power:shutdown"],
  ["turn off the computer", "power:shutdown"],
  ["cancel the shutdown", "power:cancel"],
  // volume
  ["set the volume to forty five", "volume:45"],
  ["volume 30 percent", "volume:30"],
  ["make the volume fifty", "volume:50"],
  ["turn the volume up", "volume:up"],
  ["lower the volume", "volume:down"],
  ["louder", "volume:up"],
  ["mute", "volume:mute"],
  ["unmute the sound", "volume:unmute"],
  ["full volume", "volume:100"],
  // brightness
  ["set brightness to 40", "brightness:40"],
  ["brightness to seventy", "brightness:70"],
  ["turn up the brightness", "brightness:+20"],
  ["dim the screen", "brightness:-20"],
  // media
  ["pause the music", "media:playpause"],
  ["next song", "media:next"],
  ["previous track", "media:previous"],
  // screen
  ["take a screenshot", "screenshot:"],
  ["show the desktop", "desktop:show"],
  // apps / folders / sites
  ["open notepad", "launch:notepad"],
  ["Jarvis please open the calculator", "launch:calculator"],
  ["launch chrome", "launch:chrome"],
  ["open file explorer", "launch:explorer"],
  ["open task manager", "launch:taskmanager"],
  ["open downloads", "folder:downloads"],
  ["open youtube", "website:youtube"],
  ["open github dot com", "website:github.com"],
  ["open some weird thing", "say"],
  ["close notepad", "close:notepad.exe"],
  ["close google chrome", "close:chrome.exe"],
  // search
  ["search for cheap laptops", "search:cheap laptops"],
  ["google weather in lahore", "search:weather in lahore"],
  ["search on youtube for piano music", "search:youtube:piano music"],
  // timers / notes
  ["set a timer for 5 minutes", "timer:300"],
  ["set a timer for five minutes", "timer:300"],
  ["start a timer for 1 hour 30 minutes", "timer:5400"],
  ["timer for half an hour", "timer:1800"],
  ["remind me to call mom in ten minutes", "timer:600:call mom"],
  ["cancel the timer", "timer:cancel"],
  ["what timers do I have", "info:timers"],
  ["take a note buy milk", "note:add:buy milk"],
  ["take a note: call the dentist tomorrow", "note:add:call the dentist tomorrow"],
  ["read my notes", "info:notes"],
  ["clear my notes", "note:clear"],
  // questions
  ["what time is it", "info:time"],
  ["what's the date today", "info:date"],
  ["how is my battery", "info:battery"],
  ["how's my computer", "info:status"],
  ["system status", "info:status"],
  ["run diagnostics", "info:status"],
  ["what's using the most memory", "info:top"],
  ["am I online", "info:network"],
  ["how much disk space is left", "info:disk"],
  ["what can you do", "info:help"],
  ["tell me a joke", "info:joke"],
  ["thank you", "info:thanks"],
  ["hello", "info:greeting"],
  ["Jarvis", "info:greeting"],
  ["stop talking", "control:quiet"],
  // several commands in one sentence
  ["open notepad and lower the volume", "launch:notepad + volume:down"],
  ["set brightness to 50 and then mute", "brightness:50 + volume:mute"],
  ["take a screenshot and open downloads", "screenshot: + folder:downloads"],
];

for (const [text, expected] of CASES) {
  test(`"${text}" -> ${expected}`, () => {
    const got = run(text);
    // "say" steps carry free text, so compare just the kind for those
    assert.equal(got, expected);
  });
}

test("unknown sentences return null so the AI can try", () => {
  assert.equal(plan("write me a poem about the ocean"), null);
  assert.equal(plan(""), null);
});

test("durations", () => {
  assert.equal(parseDuration("5 minutes"), 300);
  assert.equal(parseDuration("an hour"), 3600);
  assert.equal(parseDuration("two hours thirty minutes"), 9000);
  assert.equal(parseDuration("90 seconds"), 90);
  assert.equal(parseDuration("banana"), null);
  assert.equal(humanizeSeconds(5400), "1 hour and 30 minutes");
});

test("cleaning removes the wake word and politeness", () => {
  assert.equal(clean("Hey Jarvis, could you please open Notepad?"), "open notepad");
});

test("finding files and shutting down later", () => {
  assert.equal(run("Jarvis, find my CV"), "find:cv");
  assert.equal(run("where is my resume"), "find:resume");
  assert.equal(run("search my files for budget"), "find:budget");
  assert.equal(run("search for budget"), "search:budget");
  assert.equal(run("shut down in 30 minutes"), "schedule:shutdown:1800");
  assert.equal(run("shut down the pc in one hour and thirty minutes"), "schedule:shutdown:5400");
  assert.equal(run("restart the computer in ten minutes"), "schedule:restart:600");
  assert.equal(run("go to sleep in an hour"), "schedule:sleep:3600");
  assert.equal(run("shut down"), "power:shutdown");
});

test("names the person made up: routines and shortcuts", () => {
  const custom = { routines: [{ id: "work", name: "Work mode" }], shortcuts: [{ id: "s-1", name: "My Bank" }] };
  const say = (text) => plan(text, custom)?.steps.map(show).join(" + ") ?? null;
  assert.equal(say("Jarvis, start work mode"), "routine:work");
  assert.equal(say("work mode"), "routine:work");
  assert.equal(say("open my bank"), "shortcut:s-1");
  assert.equal(say("open my bank and mute"), "shortcut:s-1 + volume:mute");
  assert.equal(say("open notepad"), "launch:notepad");
});

test("Windows settings by voice", () => {
  assert.equal(run("Jarvis, turn off Wi-Fi"), "radio:wifi:off");
  assert.equal(run("turn bluetooth on"), "radio:bluetooth:on");
  assert.equal(run("turn on dark mode"), "dark:on");
  assert.equal(run("turn off dark mode"), "dark:off");
  assert.equal(run("switch to light theme"), "dark:off");
  assert.equal(run("is my wifi working"), "info:network");
  assert.equal(run("turn off the computer"), "power:shutdown");
});


// ---------- Chrome profiles ----------
test("Chrome profiles: opening one by name, in any order of words", () => {
  const chromeProfiles = [
    { dir: "Default", name: "Your Chrome" },
    { dir: "Profile 1", name: "Work" },
    { dir: "Profile 2", name: "Kiro" },
    { dir: "Profile 4", name: "Hamza Yaqoob" },
  ];
  const go = (text) => plan(text, { chromeProfiles })?.steps.map(show).join(" + ") ?? null;

  assert.equal(go("open chrome new window of kiro"), "chrome:Kiro|new");
  assert.equal(go("open kiro profile chrome"), "chrome:Kiro");
  assert.equal(go("Jarvis, open chrome with my work profile"), "chrome:Work");
  assert.equal(go("open hamza yaqoob in chrome"), "chrome:Hamza Yaqoob");
  assert.equal(go("open the kyro profile in chrome"), "chrome:Kiro", "one wrong letter from speech recognition is fine");
  assert.equal(go("launch chrome profile default"), "chrome:Your Chrome");
  assert.equal(go("open a new chrome window"), "chrome:|new");
  assert.equal(go("open chrome"), "launch:chrome", "plain Chrome is unchanged");
  assert.equal(go("open notepad"), "launch:notepad");
  assert.equal(go("open work folder in chrome and open notepad"), "chrome:Work + launch:notepad");
  assert.equal(go("open kiro"), "say", "a name alone is not enough: it could be anything");
  assert.equal(go("open chrome profile bob"), "say", "an unknown profile is not guessed");
  assert.match(plan("open chrome profile bob", { chromeProfiles }).steps[0].say, /Work, Kiro/);
  assert.equal(plan("open kiro profile chrome")?.steps[0].say?.length > 0, true, "with no profile list it says it can't");
});
