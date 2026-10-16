import "dotenv/config";
import EmbeddedPostgres from "embedded-postgres";
import { Client } from "pg";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

export const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const runtimeDirectory = resolve(projectRoot, ".local");
const settingsFile = resolve(runtimeDirectory, "runtime.json");
const clusterDirectory = resolve(runtimeDirectory, "postgres");
const settingsSchema = z.object({
  version: z.literal(1),
  password: z.string().regex(/^[a-f0-9]{64}$/),
  sessionSecret: z.string().regex(/^[a-f0-9]{96}$/),
});

async function localSettings() {
  await mkdir(runtimeDirectory, { recursive: true, mode: 0o700 });
  if (!existsSync(settingsFile)) {
    const generated = {
      version: 1,
      password: randomBytes(32).toString("hex"),
      sessionSecret: randomBytes(48).toString("hex"),
    };
    try {
      await writeFile(settingsFile, JSON.stringify(generated, null, 2) + "\n", {
        flag: "wx",
        mode: 0o600,
      });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
  const settings = settingsSchema.safeParse(
    JSON.parse(await readFile(settingsFile, "utf8")),
  );
  if (!settings.success)
    throw new Error(
      "Configuration locale .local/runtime.json invalide ; aucun secret existant n’a été remplacé.",
    );
  return settings.data;
}

export async function runLocalCommand(
  args: string[],
  environment: NodeJS.ProcessEnv,
) {
  await new Promise<void>((resolveCommand, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: projectRoot,
      stdio: "inherit",
      env: environment,
      windowsHide: true,
    });
    child.once("error", reject);
    child.once("exit", (code) =>
      code === 0
        ? resolveCommand()
        : reject(new Error("Échec de la préparation de la base locale.")),
    );
  });
}

/** Development only: preserve real accounts in a loopback-only PostgreSQL cluster. */
export async function prepareDevelopmentDatabase() {
  if (process.env.NODE_ENV === "production")
    throw new Error("La base embarquée est réservée au développement local.");

  const environment: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: process.env.NODE_ENV || "development",
    PUBLIC_URL: process.env.PUBLIC_URL || "http://127.0.0.1:5173",
    CORS_ORIGIN: process.env.CORS_ORIGIN || "http://127.0.0.1:5173",
    AUTH_ENABLED: process.env.AUTH_ENABLED || "true",
  };
  let postgres: EmbeddedPostgres | undefined;
  let started = false;
  let stage = "configuration locale";

  try {
    const settings = await localSettings();
    environment.SESSION_SECRET ||= settings.sessionSecret;
    if (!environment.DATABASE_URL) {
      environment.DATABASE_URL = `postgresql://aniworth:${settings.password}@127.0.0.1:55433/aniworth`;
      const connection = {
        host: "127.0.0.1",
        port: 55433,
        user: "aniworth",
        password: settings.password,
        database: "postgres",
        connectionTimeoutMillis: 1500,
      };
      let existing = false;
      stage = "vérification du port PostgreSQL";
      const probe = new Client(connection);
      try {
        await probe.connect();
        // Reuse only this cluster, never another PostgreSQL instance on the port.
        const result = await probe.query<{ data_directory: string }>(
          "SHOW data_directory",
        );
        if (
          resolve(result.rows[0].data_directory).toLowerCase() !==
          clusterDirectory.toLowerCase()
        )
          throw new Error("Le port 55433 est occupé par une autre base.");
        existing = true;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ECONNREFUSED")
          throw new Error(
            "Impossible de vérifier PostgreSQL sur le port local 55433. Aucun processus n’a été arrêté.",
          );
      } finally {
        await probe.end().catch(() => undefined);
      }

      if (!existing) {
        postgres = new EmbeddedPostgres({
          databaseDir: clusterDirectory,
          user: "aniworth",
          password: settings.password,
          port: 55433,
          persistent: true,
          authMethod: "scram-sha-256",
          initdbFlags: ["--set", "io_method=sync"],
          postgresFlags: ["-h", "127.0.0.1"],
          onLog: () => {},
          onError: () => {},
        });
        if (!existsSync(resolve(clusterDirectory, "PG_VERSION"))) {
          console.log("[base] Création de PostgreSQL local persistant…");
          await postgres.initialise();
        }
        stage = "démarrage de PostgreSQL";
        await postgres.start();
        started = true;
      }

      stage = "préparation de la base";
      const admin = new Client(connection);
      try {
        await admin.connect();
        const found = await admin.query(
          "SELECT 1 FROM pg_database WHERE datname = $1",
          ["aniworth"],
        );
        if (!found.rowCount) await admin.query('CREATE DATABASE "aniworth"');
      } finally {
        await admin.end();
      }
      console.log("[base] PostgreSQL local prêt sur 127.0.0.1:55433.");
    } else {
      console.log(
        "[base] Utilisation de la base configurée ; identifiants masqués.",
      );
    }

    stage = "migrations Prisma";
    await runLocalCommand(
      ["node_modules/prisma/build/index.js", "migrate", "deploy"],
      environment,
    );
    console.log(
      "[base] Migrations appliquées. Aucun catalogue ni avis de démonstration ajouté.",
    );
    return {
      environment,
      stop: async () => {
        if (started && postgres) {
          await postgres.stop();
          started = false;
        }
      },
    };
  } catch (error) {
    if (started && postgres) await postgres.stop();
    // Provider/database errors can contain credentials: do not print them.
    throw new Error(
      `La base locale n’a pas pu démarrer (${stage}, code ${(error as NodeJS.ErrnoException).code || "indisponible"}). Les données existantes sont conservées.`,
    );
  }
}
