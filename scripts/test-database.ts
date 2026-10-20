import EmbeddedPostgres from "embedded-postgres";
import { spawn } from "node:child_process";
import { randomBytes, randomInt } from "node:crypto";
import { resolve } from "node:path";
import { mkdir, mkdtemp } from "node:fs/promises";
await mkdir(resolve(".local"), { recursive: true });
const databaseDir = await mkdtemp(resolve(".local/test-postgres-"));
const password = randomBytes(24).toString("hex");
const port = randomInt(55000, 56000);
const pg = new EmbeddedPostgres({
  databaseDir,
  user: "aniscope_test",
  password,
  port,
  persistent: false,
  authMethod: "scram-sha-256",
  initdbFlags: ["--set", "io_method=sync"],
  postgresFlags: ["-h", "127.0.0.1"],
  onLog: () => {},
  onError: (message) => console.error(String(message).replaceAll(password, "[REDACTED]")),
});
const run = (args: string[]) =>
  new Promise<void>((res, rej) => {
    const child = spawn(process.execPath, args, {
      stdio: "inherit",
      env: process.env,
      windowsHide: true,
    });
    child.on("exit", (code) =>
      code === 0 ? res() : rej(new Error("Command failed: " + args[0])),
    );
    child.on("error", rej);
  });
try {
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("aniscope_test");
  process.env.DATABASE_URL = `postgresql://aniscope_test:${password}@127.0.0.1:${port}/aniscope_test`;
  process.env.TEST_DATABASE_URL = process.env.DATABASE_URL;
  await run(["node_modules/prisma/build/index.js", "migrate", "deploy"]);
  // Optional Vitest file filters keep a focused database check reproducible
  // without rerunning unrelated unit/browser suites.
  await run(["node_modules/vitest/vitest.mjs", "run", ...process.argv.slice(2)]);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await pg.stop();
}
// Windows PostgreSQL children can retain inherited pipe handles after shutdown.
// Stop the cluster first, then close this runner explicitly with the test exit code.
process.exit(process.exitCode || 0);
