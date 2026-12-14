import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";
const baseURL = "http://127.0.0.1:3319";
process.env.PP_TEST_PASS ??= randomBytes(18).toString("hex");
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 30000,
  use: { baseURL },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3319",
    url: baseURL,
    reuseExistingServer: false,
    env: {
      PP_TEST: "yes",
      PP_ADMIN_EMAIL: "admin@pedalpoint.test",
      PP_ADMIN_PASSWORD: process.env.PP_TEST_PASS,
      GEMINI_API_KEY: "",
      DATABASE_URL: "",
    },
  },
});
