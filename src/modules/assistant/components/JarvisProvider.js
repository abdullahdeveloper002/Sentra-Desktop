"use client";

// Jarvis's "voice and memory" for the whole window. It lives above the pages, so
// listening and timers keep working while you look at the Dashboard or Controls.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { cleanTranscript, isWake, sentences } from "@/modules/assistant/voice-logic";

const JarvisContext = createContext(null);
export const useJarvis = () => useContext(JarvisContext);

const WELCOME = {
  role: "assistant",
  text: "Hello. I'm Jarvis. Press the microphone and say “Jarvis, what can you do?”, or type below.",
};

// useState that is remembered after the app is closed.
function useStored(key, fallback) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? fallback : JSON.parse(saved);
    } catch {
      return fallback;
    }
  });
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);
  return [value, setValue];
}

function chooseVoice(voices, wanted) {
  const english = voices.filter((v) => v.lang.startsWith("en"));
  return (
    voices.find((v) => v.name === wanted) ||
    english.find((v) => /george|ryan|david|mark|guy/i.test(v.name)) || // a butler-like male voice
    english[0] ||
    voices[0] ||
    null
  );
}

export function JarvisProvider({ pc, children }) {
  const [messages, setMessages] = useState([WELCOME]);
  const [listen, setListen] = useState("off"); // off | starting | listening | error
  const [problem, setProblem] = useState("");
  const [heard, setHeard] = useState(null); // { text, ignored }
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voices, setVoices] = useState([]);
  const [volume, setVolume] = useState(null); // { level, muted }
  const [pack, setPack] = useState(null); // the better voice (Whisper + Piper): { installed, installing, percent, label, … }
  const [betterProblem, setBetterProblem] = useState(""); // why we went back to the Windows voice
  const [transcribing, setTranscribing] = useState(false);

  const [mode, setMode] = useStored("jarvis.mode", "wake");
  const [speakOn, setSpeakOn] = useStored("jarvis.speak", true);
  const [voiceName, setVoiceName] = useStored("jarvis.voice", "");
  const [rate, setRate] = useStored("jarvis.rate", 1);
  const [better, setBetter] = useStored("jarvis.better", true); // use the better voice when it is installed

  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const busyRef = useRef(false);
  const speakingRef = useRef(null); // the sentence being spoken
  const deafUntil = useRef(0); // don't let Jarvis hear itself
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const rateRef = useRef(rate);
  rateRef.current = rate;
  const useBetter = Boolean(better && pack?.installed && !betterProblem);
  const betterRef = useRef(false);
  betterRef.current = useBetter;
  const packRef = useRef(null);
  packRef.current = pack;
  const earsRef = useRef(null); // the microphone of the better voice
  const audioRef = useRef(null); // the sentence Piper is saying now
  const talkToken = useRef(0); // changes whenever speaking is stopped
  const waitingSentences = useRef(0);
  const failures = useRef(0); // listening attempts in a row that did not work

  useEffect(() => {
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);

  const refreshVolume = useCallback(async () => {
    const v = await pc.getVolume();
    setVolume(v.supported ? v : null);
  }, [pc]);

  useEffect(() => {
    refreshVolume();
  }, [refreshVolume]);

  useEffect(() => {
    pc.voicePackStatus().then(setPack).catch(() => {}); // an app that is only half updated just has no better voice
  }, [pc]);

  const stopSpeaking = useCallback(() => {
    talkToken.current++;
    speakingRef.current = null;
    deafUntil.current = Date.now() + 500;
    window.speechSynthesis.cancel();
    audioRef.current?.pause();
    audioRef.current = null;
    setSpeaking(false);
  }, []);

  // plays one sentence of Piper's voice and waits until it is over (or stopped)
  function play(bytes) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
      const audio = new Audio(url);
      audio.preservesPitch = true;
      audio.playbackRate = rateRef.current;
      audioRef.current = audio;
      const done = () => {
        URL.revokeObjectURL(url);
        if (audioRef.current === audio) audioRef.current = null;
        resolve();
      };
      audio.addEventListener("ended", done);
      audio.addEventListener("pause", done);
      audio.addEventListener("error", done);
      audio.play().catch(done);
    });
  }

  // The better voice: sentence by sentence, so the first one starts while the next is still being made.
  async function speakBetter(text) {
    const token = ++talkToken.current;
    const alive = () => talkToken.current === token;
    const me = {};
    speakingRef.current = me;
    setSpeaking(true);
    try {
      const parts = sentences(text);
      let next = pc.speakText(parts[0]);
      for (let i = 0; i < parts.length; i++) {
        const res = await next;
        if (!alive()) return;
        if (i + 1 < parts.length) next = pc.speakText(parts[i + 1]);
        if (!res.ok) throw new Error(res.error);
        if (res.audio) await play(res.audio);
        if (!alive()) return;
      }
    } catch (err) {
      if (!alive()) return;
      setBetterProblem(
        err.message === "blocked"
          ? "Windows blocked the speaking program on this PC, so the Windows voice is used."
          : "The natural voice could not start, so the Windows voice is used."
      );
      speakWindows(text);
      return;
    }
    if (speakingRef.current === me) {
      speakingRef.current = null;
      deafUntil.current = Date.now() + 800;
      setSpeaking(false);
    }
  }

  function speak(text) {
    if (!speakOn || !text) return;
    stopSpeaking();
    if (betterRef.current) speakBetter(text);
    else speakWindows(text);
  }

  function speakWindows(text) {
    const sentence = new SpeechSynthesisUtterance(text);
    const voice = chooseVoice(window.speechSynthesis.getVoices(), voiceName);
    if (voice) sentence.voice = voice;
    sentence.rate = rate;
    sentence.pitch = 0.95;
    speakingRef.current = sentence;
    setSpeaking(true);
    const done = () => {
      if (speakingRef.current !== sentence) return;
      speakingRef.current = null;
      deafUntil.current = Date.now() + 800;
      setSpeaking(false);
    };
    sentence.onend = done;
    sentence.onerror = done;
    setTimeout(done, 4000 + text.length * 100); // safety net if "end" never fires
    window.speechSynthesis.speak(sentence);
  }

  const add = (message) => setMessages((list) => [...list.slice(-60), message]);

  async function send(text) {
    const clean = text.trim();
    if (!clean || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    const history = messagesRef.current.filter((m) => m !== WELCOME).slice(-8);
    add({ role: "user", text: clean });
    try {
      const res = await pc.command(clean, history);
      if (res.reply) add({ role: "assistant", text: res.reply, results: res.results });
      if (res.silence) stopSpeaking();
      else speak(res.reply);
      if (res.results?.some((r) => r.label.startsWith("Volume"))) refreshVolume();
    } catch (err) {
      add({ role: "assistant", text: `Something went wrong: ${err.message}` });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function stopListeningAll() {
    earsRef.current?.stop();
    earsRef.current = null;
    await pc.stopListening();
    setListen("off");
  }

  async function startWindowsListening(forMode) {
    setListen("starting");
    await pc.startListening(forMode);
  }

  // The better voice listens all the time but only keeps a sentence when someone talks.
  async function startBetterListening() {
    const { startEars } = await import("@/modules/assistant/components/ears");
    earsRef.current = await startEars({
      onSentence: (bytes) => sentenceRef.current(bytes),
      isMuted: () => Boolean(speakingRef.current || busyRef.current || Date.now() < deafUntil.current),
    });
    pc.warmVoice().catch(() => {});
    setListen("listening");
  }

  async function toggleListening() {
    if (listen === "listening" || listen === "starting") return stopListeningAll();
    setProblem("");
    setListen("starting");
    // ask now, so "microphone on at start" works before the first screen has finished loading
    const status = packRef.current ?? (await pc.voicePackStatus().catch(() => null));
    if (status && !packRef.current) setPack(status);
    if (better && status?.installed && !betterProblem) {
      try {
        await startBetterListening();
        return;
      } catch (err) {
        if (err?.name === "NotAllowedError" || err?.name === "NotFoundError") {
          setListen("error");
          setProblem(err.name === "NotFoundError" ? "No microphone was found." : "The microphone is blocked.");
          return;
        }
        setBetterProblem("The natural listening could not start, so the Windows voice is used.");
      }
    }
    await startWindowsListening(modeRef.current);
  }

  async function changeMode(next) {
    setMode(next);
    // the better voice reads the mode as it goes; the Windows voice has to be started again
    if (!earsRef.current && (listen === "listening" || listen === "starting")) await pc.startListening(next);
  }

  // One sentence from the better microphone: understand it, then answer it.
  const sentenceRef = useRef(() => {});
  sentenceRef.current = async (bytes) => {
    waitingSentences.current++;
    setTranscribing(true);
    let res;
    try {
      res = await pc.transcribe(bytes);
    } catch {
      res = { ok: false, error: "failed" };
    } finally {
      waitingSentences.current--;
      setTranscribing(waitingSentences.current > 0);
    }
    if (!earsRef.current) return; // switched off while it was thinking
    if (res.ok) failures.current = 0;
    else {
      if (res.error === "failed") failures.current++;
      if (res.error === "blocked" || res.error === "not-installed" || failures.current >= 3) {
        // this PC will not run it: go back to the voice that comes with Windows
        setBetterProblem(
          res.error === "blocked"
            ? "Windows blocked the listening program on this PC, so the Windows voice is used."
            : "The natural listening could not run, so the Windows voice is used."
        );
        earsRef.current.stop();
        earsRef.current = null;
        startWindowsListening(modeRef.current);
      }
      return;
    }
    const text = cleanTranscript(res.text);
    if (!text) return;
    if (modeRef.current === "wake" && !isWake(text)) return; // not for Jarvis
    if (speakingRef.current || busyRef.current || Date.now() < deafUntil.current) return;
    setHeard({ text, ignored: false });
    send(text);
  };

  // Messages coming from the app. The ref keeps the handler up to date.
  const onEvent = useRef(() => {});
  onEvent.current = (event) => {
    if (event.type === "voice-status") {
      if (event.state === "error") {
        setListen("error");
        setProblem(event.message || "The microphone could not be started.");
      } else {
        setListen(event.state === "stopped" ? "off" : event.state);
      }
    } else if (event.type === "heard") {
      if (speakingRef.current || busyRef.current || Date.now() < deafUntil.current) return;
      // Ignore mumbles and background noise the recogniser is unsure about.
      const sureEnough = event.confidence >= (mode === "wake" ? 0.3 : 0.5);
      setHeard({ text: event.text, ignored: !sureEnough });
      if (sureEnough) send(event.text);
    } else if (event.type === "voicepack") {
      const { type, ...status } = event;
      setPack(status);
      if (status.installed) setBetterProblem("");
    } else if (event.type === "say") {
      speak(event.text); // it is only spoken here: the bell in the top bar keeps the text
    } else if (event.type === "toggle-listen") {
      toggleListening();
    } else if (event.type === "mini-send") {
      send(event.text);
    } else if (event.type === "mini-quiet") {
      stopSpeaking();
    }
  };

  // the small Jarvis shows the last question and answer of this same conversation
  useEffect(() => {
    const asked = messages.findLastIndex((m) => m.role === "user");
    pc.miniShare?.({
      listen, mode, busy, speaking, transcribing,
      question: messages[asked]?.text ?? "",
      reply: asked < 0 ? "" : messages.slice(asked + 1).map((m) => m.text).join(" "),
    });
  }, [pc, messages, listen, mode, busy, speaking, transcribing]);

  useEffect(() => {
    const unsubscribe = pc.onEvent((event) => onEvent.current(event));
    return () => {
      unsubscribe();
      earsRef.current?.stop();
      pc.stopListening();
    };
  }, [pc]);

  const value = {
    messages, listen, problem, heard, busy, speaking, voices, volume,
    mode, speakOn, voiceName, rate,
    pack, better, betterProblem, useBetter, transcribing,
    setBetter: async (on) => {
      setBetter(on);
      if (earsRef.current || listen === "listening") await stopListeningAll(); // start it again to use the other voice
    },
    installPack: async () => {
      const result = await pc.installVoicePack();
      setPack(await pc.voicePackStatus());
      return result;
    },
    clearChat: () => {
      stopSpeaking();
      setMessages([WELCOME]);
      setHeard(null);
    },
    cancelPack: () => pc.cancelVoicePack(),
    removePack: async () => {
      await stopListeningAll();
      stopSpeaking();
      const result = await pc.removeVoicePack();
      setPack(await pc.voicePackStatus());
      return result;
    },
    send, toggleListening, changeMode, stopSpeaking, speak,
    setSpeakOn, setVoiceName, setRate,
    unmute: async () => {
      await pc.volume("50");
      await refreshVolume();
    },
  };

  return <JarvisContext.Provider value={value}>{children}</JarvisContext.Provider>;
}
