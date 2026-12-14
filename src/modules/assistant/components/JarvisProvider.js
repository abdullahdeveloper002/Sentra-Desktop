"use client";

// Jarvis's "voice and memory" for the whole window. It lives above the pages, so
// listening and timers keep working while you look at the Dashboard or Controls.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

const JarvisContext = createContext(null);
export const useJarvis = () => useContext(JarvisContext);

export const WELCOME = {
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

  const [mode, setMode] = useStored("jarvis.mode", "wake");
  const [speakOn, setSpeakOn] = useStored("jarvis.speak", true);
  const [voiceName, setVoiceName] = useStored("jarvis.voice", "");
  const [rate, setRate] = useStored("jarvis.rate", 1);

  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const busyRef = useRef(false);
  const speakingRef = useRef(null); // the sentence being spoken
  const deafUntil = useRef(0); // don't let Jarvis hear itself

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

  const stopSpeaking = useCallback(() => {
    speakingRef.current = null;
    deafUntil.current = Date.now() + 500;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  function speak(text) {
    if (!speakOn || !text) return;
    stopSpeaking();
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

  async function toggleListening() {
    if (listen === "listening" || listen === "starting") {
      await pc.stopListening();
      setListen("off");
    } else {
      setProblem("");
      setListen("starting");
      await pc.startListening(mode);
    }
  }

  async function changeMode(next) {
    setMode(next);
    if (listen === "listening" || listen === "starting") await pc.startListening(next);
  }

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
    } else if (event.type === "say") {
      add({ role: "assistant", text: event.text });
      speak(event.text);
    } else if (event.type === "toggle-listen") {
      toggleListening();
    }
  };

  useEffect(() => {
    const unsubscribe = pc.onEvent((event) => onEvent.current(event));
    return () => {
      unsubscribe();
      pc.stopListening();
    };
  }, [pc]);

  const value = {
    messages, listen, problem, heard, busy, speaking, voices, volume,
    mode, speakOn, voiceName, rate,
    send, toggleListening, changeMode, stopSpeaking, speak,
    setSpeakOn, setVoiceName, setRate,
    unmute: async () => {
      await pc.volume("50");
      await refreshVolume();
    },
  };

  return <JarvisContext.Provider value={value}>{children}</JarvisContext.Provider>;
}
