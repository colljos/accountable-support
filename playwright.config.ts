import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

// The tests start the app themselves, on their own ports and with a database of their own.
const frontendPort = 5190;
const backendPort = 8790;
const dbFile = join(mkdtempSync(join(tmpdir(), "support-e2e-")), "e2e.db");

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${frontendPort}`,
    channel: "chrome",
    trace: "off",
  },
  webServer: {
    command: "node scripts/dev.mjs",
    url: `http://localhost:${frontendPort}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      SUPPORT_DB: dbFile,
      SUPPORT_FRONTEND_PORT: String(frontendPort),
      SUPPORT_BACKEND_PORT: String(backendPort),
    },
  },
});
