"use client";

import { useEffect, useRef } from "react";

// Runs `callback` now and then every `ms` milliseconds, until the page closes.
// `onlyVisible`: rest while the window is minimised or hidden, and catch up when it is back.
export function usePolling(callback, ms, { onlyVisible = false } = {}) {
  const saved = useRef(callback);
  saved.current = callback;

  useEffect(() => {
    let resting = false;
    const tick = () => {
      if (!resting) saved.current();
    };
    tick();
    const id = setInterval(tick, ms);
    const unsubscribe =
      onlyVisible &&
      window.pc?.onEvent((event) => {
        if (event.type !== "window" || resting === !event.visible) return;
        resting = !event.visible;
        tick();
      });
    return () => {
      clearInterval(id);
      if (unsubscribe) unsubscribe();
    };
  }, [ms, onlyVisible]);
}
