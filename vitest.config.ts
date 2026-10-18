import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    environment: "node",
    env: {
      NODE_ENV: "test",
      ANILIST_ENABLED: "false",
      MAL_ENABLED: "false",
      JIKAN_ENABLED: "false",
      KITSU_ENABLED: "false",
      TENRAI_ENABLED: "false",
      AUTH_ENABLED: "false",
      CATALOG_ONLY: "false",
      TRANSLATION_ENABLED: "false",
      AI_PROVIDER: "disabled",
    },
    testTimeout: 20000,
    fileParallelism: false,
  },
});
