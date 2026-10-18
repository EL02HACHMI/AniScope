import { defineConfig, devices } from "@playwright/test";
const offline = process.env.OFFLINE_E2E === "true";
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: offline ? "https://aniworth.test" : "http://127.0.0.1:5173",
    trace: "retain-on-failure",
  },
  webServer: offline
    ? undefined
    : {
        command: "npm run dev",
        url: "http://127.0.0.1:5173",
        reuseExistingServer: !process.env.CI,
        timeout: 60000,
        env: {
          MAL_ENABLED: "false",
          JIKAN_ENABLED: "false",
          KITSU_ENABLED: "false",
          TENRAI_ENABLED: "false",
          ANILIST_ENABLED: "false",
          AUTH_ENABLED: "false",
          AI_PROVIDER: "disabled",
        },
      },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
