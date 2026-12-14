"use client";

import { useEffect, useRef } from "react";

// Runs `callback` now and then every `ms` milliseconds, until the page closes.
export function usePolling(callback, ms) {
  const saved = useRef(callback);
  saved.current = callback;

  useEffect(() => {
    let stopped = false;
    const tick = () => {
      if (!stopped) saved.current();
    };
    tick();
    const id = setInterval(tick, ms);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [ms]);
}
