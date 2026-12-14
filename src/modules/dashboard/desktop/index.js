// Dashboard module (PC side): processor, memory, disk, battery and network readings.

const dns = require("node:dns");
const fs = require("node:fs");
const os = require("node:os");
const { run, powershell } = require("../../../shared/desktop/shell");

module.exports = function dashboardModule() {
  let lastCpu = os.cpus();
  let lastStats = null;

  function cpuPercent() {
    const now = os.cpus();
    let idle = 0;
    let total = 0;
    now.forEach((cpu, i) => {
      for (const key of Object.keys(cpu.times)) total += cpu.times[key] - lastCpu[i].times[key];
      idle += cpu.times.idle - lastCpu[i].times.idle;
    });
    lastCpu = now;
    return total > 0 ? Math.round(((total - idle) / total) * 100) : 0;
  }

  async function diskInfo() {
    try {
      const drive = (process.env.SystemDrive || "C:") + "\\";
      const s = await fs.promises.statfs(drive);
      const total = s.blocks * s.bsize;
      const free = s.bavail * s.bsize;
      return {
        totalGb: total / 1024 ** 3,
        usedGb: (total - free) / 1024 ** 3,
        percent: Math.round(((total - free) / total) * 100),
      };
    } catch {
      return null;
    }
  }

  async function getStats() {
    const total = os.totalmem();
    const used = total - os.freemem();
    lastStats = {
      cpu: cpuPercent(),
      cpuName: os.cpus()[0].model.trim(),
      threads: os.cpus().length,
      memUsedGb: used / 1024 ** 3,
      memTotalGb: total / 1024 ** 3,
      memPercent: Math.round((used / total) * 100),
      disk: await diskInfo(),
      uptimeHours: os.uptime() / 3600,
      host: os.hostname(),
      user: os.userInfo().username,
      platform: `${os.type()} ${os.release()}`,
    };
    return lastStats;
  }

  async function getBattery() {
    try {
      const out = await powershell(
        "Get-CimInstance Win32_Battery | Select-Object -First 1 EstimatedChargeRemaining,BatteryStatus | ConvertTo-Json -Compress"
      );
      if (!out.trim()) return { present: false };
      const b = JSON.parse(out);
      return { present: true, percent: b.EstimatedChargeRemaining, charging: b.BatteryStatus !== 1 };
    } catch {
      return { present: false };
    }
  }

  async function getNetwork() {
    let name = null;
    try {
      const out = await run("netsh", ["wlan", "show", "interfaces"]);
      name = out.match(/^\s*SSID\s*:\s*(.+?)\s*$/m)?.[1] ?? null;
    } catch {
      // no Wi-Fi adapter, or Wi-Fi is off
    }
    let online = false;
    try {
      await dns.promises.lookup("www.microsoft.com");
      online = true;
    } catch {
      // no internet
    }
    return { online, name };
  }

  return {
    api: { getStats, peekStats: () => lastStats, getBattery, getNetwork },
    handlers: { "pc:stats": getStats },
  };
};
