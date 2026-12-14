"use client";

// "Turn the microphone on at start": does it once, when the app opens.

import { useEffect } from "react";
import { useJarvis } from "@/modules/assistant/components/JarvisProvider";

let asked = false;

export default function AutoListen({ pc }) {
  const { toggleListening } = useJarvis();
  useEffect(() => {
    if (asked) return;
    asked = true;
    pc.getSettings().then((s) => s.listenOnStart && toggleListening()).catch(() => {}); // app half updated
  }, []);
  return null;
}
