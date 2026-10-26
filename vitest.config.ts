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
      // Keep unit tests independent from the developer's optional .env
      // provider, output allowance and response API style.
      AI_BASE_URL: "https://api.openai.com/v1",
      AI_CLIENT: "generic",
      AI_MAX_REVIEWS: "20",
      COMMUNITY_ANALYSIS_RETRY_DELAY_MS: "0",
    },
    testTimeout: 20000,
    fileParallelism: false,
  },
});
