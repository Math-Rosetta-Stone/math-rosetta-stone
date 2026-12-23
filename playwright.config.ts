import { defineConfig, devices } from "@playwright/test";

// Set E2E_BASE_URL to test a running deployment instead of the dev server.
const deployed = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "e2e",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: deployed || "http://127.0.0.1:3000",
    ignoreHTTPSErrors: Boolean(deployed),
  },
  webServer: deployed
    ? undefined
    : {
        command: "npm run dev",
        url: "http://127.0.0.1:3000/api/terms",
        reuseExistingServer: true,
      },
});
