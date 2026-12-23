import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3100" },
  webServer: [
    { command: "node e2e/fake-model.mjs", url: "http://127.0.0.1:4010", reuseExistingServer: false },
    {
      // Тестируем именно production-сборку.
      command: "npm run build && npx next start -H 127.0.0.1 -p 3100",
      url: "http://127.0.0.1:3100",
      timeout: 180_000,
      reuseExistingServer: false,
      env: {
        LLM_PROVIDER: "anthropic",
        ANTHROPIC_API_KEY: "fake-key-for-e2e",
        ANTHROPIC_BASE_URL: "http://127.0.0.1:4010",
        DEMO_ENABLED: "true",
        RATE_LIMIT_PER_MINUTE: "1000",
        DAILY_REQUEST_LIMIT: "1000",
      },
    },
  ],
});
