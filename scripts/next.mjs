// Starts Next.js, falling back to its WebAssembly compiler when the normal one is blocked.
//
// Why: on some Windows PCs, Smart App Control blocks Next.js's native compiler
// file (next-swc.win32-x64-msvc.node), and `next dev` fails with
// "Failed to load SWC binary". The WebAssembly version runs inside Node.js, so
// it isn't blocked. It's slower and works only with webpack, not Turbopack, so
// it's used only when the native compiler can't load.
//
// Usage: node scripts/next.mjs <dev|build|start> [extra next options]
//
// NEXT_TEST_WASM_DIR is a Next.js setting meant for its own tests, and it may
// change in a future Next.js version. Next doesn't find the installed
// @next/swc-wasm-nodejs package on its own, so we point it there.
// Keep @next/swc-wasm-nodejs at exactly the same version as `next`.

import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const [command = "dev", ...extraArgs] = process.argv.slice(2);

// npm installs only the native compiler package for this computer
// (e.g. @next/swc-win32-x64-msvc). Try loading it the same way Next.js would.
function nativeCompilerLoads() {
  const scopeDir = path.join(path.dirname(require.resolve("next/package.json")), "..", "@next");
  let packages = [];
  try {
    packages = fs.readdirSync(scopeDir).filter((name) => name.startsWith("swc-") && !name.startsWith("swc-wasm"));
  } catch {
    return false;
  }
  return packages.some((name) => {
    try {
      require(`@next/${name}`);
      return true;
    } catch {
      return false;
    }
  });
}

function wasmSetup() {
  const nextVersion = require("next/package.json").version;
  const wasmVersion = require("@next/swc-wasm-nodejs/package.json").version;
  if (nextVersion !== wasmVersion) {
    console.error(
      `@next/swc-wasm-nodejs is ${wasmVersion} but next is ${nextVersion}. ` +
        `Run: npm install --save-dev --save-exact @next/swc-wasm-nodejs@${nextVersion}`,
    );
    process.exit(1);
  }

  console.log("ℹ Native Next.js compiler is blocked on this computer, so using the slower WebAssembly compiler (webpack).\n");
  return {
    args: command === "dev" || command === "build" ? ["--webpack"] : [],
    env: { NEXT_TEST_WASM_DIR: path.dirname(require.resolve("@next/swc-wasm-nodejs/wasm.js")) },
  };
}

const { args, env } = nativeCompilerLoads() ? { args: [], env: {} } : wasmSetup();

const child = spawn(process.execPath, [require.resolve("next/dist/bin/next"), command, ...args, ...extraArgs], {
  stdio: "inherit",
  env: { ...process.env, ...env },
});

// Pass Ctrl+C through to Next.js so it shuts down cleanly.
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
