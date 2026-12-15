"use client";

// The page inside the small Jarvis box (electron/mini.js).

import { useEffect, useState } from "react";
import MiniJarvis from "@/modules/assistant/components/MiniJarvis";

export default function Mini() {
  const [pc, setPc] = useState(null);
  useEffect(() => {
    setPc(window.pc ?? null);
  }, []);
  return pc && <MiniJarvis pc={pc} />;
}
