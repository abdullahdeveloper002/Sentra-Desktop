"use client";

import { Mic, MicOff } from "lucide-react";
import { useJarvis } from "@/modules/assistant/components/JarvisProvider";

// Top bar: shows from every page whether the microphone is on.
export default function MicStatus() {
  const { listen, toggleListening } = useJarvis();
  const on = listen === "listening";
  return (
    <button className={"btn mic-status" + (on ? " primary" : "")} onClick={toggleListening} data-tip="Ctrl + Alt + J">
      {on ? <Mic size={15} /> : <MicOff size={15} />}
      {on ? "Listening" : listen === "starting" ? "Starting…" : "Mic off"}
    </button>
  );
}
