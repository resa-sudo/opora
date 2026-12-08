import { createServer } from "vite";
import { spawn } from "node:child_process";
// Own the server in this process: no orphan npm/Vite grandchildren on Windows.
// A separate port keeps an interactive development session untouched.
const server = await createServer({
  server: { host: "127.0.0.1", port: 5175, strictPort: true },
});
try {
  await server.listen();
  const child = spawn(
    process.execPath,
    ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)],
    {
      stdio: "inherit",
      env: { ...process.env, OPORA_TEST_URL: "http://127.0.0.1:5175" },
    },
  );
  process.exitCode = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => resolve(code ?? 1));
  });
} finally {
  await server.close();
}
