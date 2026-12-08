import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
await import("./test-assets.mjs");
const args = [
  "node_modules/playwright/cli.js",
  "install",
  "chromium",
  "--only-shell",
];
if (process.platform === "linux") args.push("--with-deps");
const result = spawnSync(process.execPath, args, {
  stdio: "inherit",
  env: {
    ...process.env,
    PLAYWRIGHT_BROWSERS_PATH: resolve(".cache/ms-playwright"),
  },
});
process.exitCode = result.status ?? 1;
