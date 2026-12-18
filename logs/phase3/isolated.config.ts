import base from "../../playwright.config";
import { resolve } from "node:path";
if (!base.webServer || Array.isArray(base.webServer))
  throw Error("Expected isolated server");
const original = process.env.PP_BASELINE === "1";
export default {
  ...base,
  webServer: {
    ...base.webServer,
    cwd: resolve(__dirname, "../../.data/phase3/site"),
    command:
      "node ../../../node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3319",
  },
  testDir: resolve(__dirname, original ? "../../tests" : ".."),
  testMatch: original
    ? "**/tests/store.spec.ts"
    : [
        "**/logs/verification/phase2.spec.ts",
        "**/logs/phase3/conflicts.spec.ts",
        "**/logs/regression/purchase.spec.ts",
      ],
};
