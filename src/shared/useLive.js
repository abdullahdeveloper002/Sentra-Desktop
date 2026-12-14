"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// A list from the PC side that stays fresh: loaded when the page opens, and
// again whenever the app says `what` changed (also when Jarvis changed it).
export function useLive(pc, what, load) {
  const [data, setData] = useState(null); // null = still loading
  const saved = useRef(load);
  saved.current = load;
  const refresh = useCallback(async () => setData(await saved.current()), []);

  useEffect(() => {
    refresh();
    return pc.onEvent((event) => {
      if (event.type === "changed" && event.what === what) refresh();
    });
  }, [pc, what, refresh]);

  return [data, refresh];
}
