"use client";

// One place that reads the PC every 2 seconds, so the sidebar and the Dashboard
// show the same numbers and the chart keeps its history when you change page.

import { createContext, useContext, useEffect, useState } from "react";
import { usePolling } from "@/shared/hooks";

const StatsContext = createContext({ stats: null, history: [], battery: null });
export const useStats = () => useContext(StatsContext);

export const HISTORY = 60; // samples kept (2 minutes)

function useBattery() {
  const [battery, setBattery] = useState(null);
  useEffect(() => {
    let b;
    let gone = false;
    const update = () => setBattery({ level: Math.round(b.level * 100), charging: b.charging });
    navigator.getBattery?.().then((result) => {
      if (gone) return;
      b = result;
      update();
      b.addEventListener("levelchange", update);
      b.addEventListener("chargingchange", update);
    });
    return () => {
      gone = true;
      b?.removeEventListener("levelchange", update);
      b?.removeEventListener("chargingchange", update);
    };
  }, []);
  return battery;
}

export function StatsProvider({ pc, children }) {
  const [data, setData] = useState({ stats: null, history: [] });
  const battery = useBattery();

  usePolling(async () => {
    const stats = await pc.getStats();
    setData((d) => ({ stats, history: [...d.history.slice(1 - HISTORY), { cpu: stats.cpu, mem: stats.memPercent }] }));
  }, 2000);

  return <StatsContext.Provider value={{ ...data, battery }}>{children}</StatsContext.Provider>;
}
