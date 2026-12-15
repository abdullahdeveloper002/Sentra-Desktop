// Small helpers every module uses to run a Windows command and report the result.

const { execFile } = require("node:child_process");

function run(file, args, options) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, timeout: 60000, ...options }, (err, stdout) =>
      err ? reject(err) : resolve(stdout)
    );
  });
}

const powershell = (script) =>
  run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script]);

// runs one of our own .ps1 files
const powershellFile = (file, args = [], options) =>
  run("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", file, ...args], options);

const ok = (extra = {}) => ({ ok: true, ...extra });
const fail = (error) => ({ ok: false, error });

module.exports = { run, powershell, powershellFile, ok, fail };
