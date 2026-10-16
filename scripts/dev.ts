import { localAIAvailable, prepareLocalAI } from "../server/local-ai.js";
import { concurrently } from "concurrently";
import { prepareDevelopmentDatabase, projectRoot } from "./local-database.js";

let stopDatabase: (() => Promise<void>) | undefined;
let interrupted = false;
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    interrupted = true;
  });

try {
  const database =
    process.env.AUTH_ENABLED === "true"
      ? await prepareDevelopmentDatabase()
      : {
          environment: {
            ...process.env,
            AUTH_ENABLED: "false",
            DATABASE_URL: "",
          },
          stop: async () => {},
        };
  stopDatabase = database.stop;
  if (
    (database.environment.AI_PROVIDER || "local") === "local" &&
    !localAIAvailable()
  ) {
    console.log("[ia] Préparation du modèle local multilingue…");
    try {
      await prepareLocalAI();
    } catch {
      console.warn(
        "[ia] Modèle local indisponible. Relancez npm run ai:prepare pour activer l’analyse.",
      );
    }
  }
  if (!interrupted) {
    const { result } = concurrently(
      [
        {
          name: "api",
          command: "tsx watch server/index.ts",
          env: database.environment,
        },
        {
          name: "web",
          command: "vite --host 127.0.0.1 --strictPort",
          env: database.environment,
        },
      ],
      {
        cwd: projectRoot,
        prefix: "name",
        killOthersOn: ["failure", "success"],
        killTimeout: 3000,
      },
    );
    await result;
  }
} catch (error) {
  if (!interrupted) {
    console.error(
      error instanceof Error
        ? error.message
        : "Le serveur de développement s’est arrêté.",
    );
    process.exitCode = 1;
  }
} finally {
  await stopDatabase?.();
}

// PostgreSQL pipes can remain open on Windows after shutdown.
process.exit(process.exitCode || 0);
