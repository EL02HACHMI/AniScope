import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { prepareLocalAI, LOCAL_AI_CACHE } from "../server/local-ai.js";

console.log("Preparing the public multilingual semantic model on CPU (approximately 136 MB on first run)...");
try {
  const evidence = await prepareLocalAI();
  await mkdir(LOCAL_AI_CACHE, { recursive: true });
  await writeFile(resolve(LOCAL_AI_CACHE, "verification.json"), JSON.stringify(evidence, null, 2) + "\n");
  console.log(JSON.stringify(evidence, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : "Local AI preparation failed");
  process.exitCode = 1;
}
