import base from "../../playwright.config";
import { resolve } from "node:path";
if (!base.webServer || Array.isArray(base.webServer))
  throw Error("Expected isolated server");
export default {
  ...base,
  webServer: { ...base.webServer, cwd: resolve(__dirname, "../..") },
  testDir: ".",
  testMatch: "phase2.spec.ts",
};
