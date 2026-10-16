import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
const environment: NodeJS.ProcessEnv = { ...process.env, OFFLINE_E2E: "true" };
if (
  process.platform === "win32" &&
  !environment.PLAYWRIGHT_BROWSERS_PATH &&
  process.env.USERPROFILE
) {
  const installed = resolve(
    process.env.USERPROFILE,
    "AppData",
    "Local",
    "ms-playwright",
  );
  if (existsSync(installed)) environment.PLAYWRIGHT_BROWSERS_PATH = installed;
}
const child = spawn(
  process.execPath,
  ["node_modules/@playwright/test/cli.js", "test"],
  { env: environment, stdio: "inherit", windowsHide: true },
);
child.on("error", () => {
  console.error("Impossible de démarrer les tests Chromium hors réseau.");
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code || 0;
});
