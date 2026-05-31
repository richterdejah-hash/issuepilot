import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = dirname(fileURLToPath(import.meta.url));
const workspaceRoot = resolve(root, "../..");

export default defineConfig({
  resolve: {
    alias: {
      "@issuepilot/config": resolve(workspaceRoot, "packages/config/src/index.ts"),
      "@issuepilot/core": resolve(workspaceRoot, "packages/core/src/index.ts"),
      "@issuepilot/database": resolve(workspaceRoot, "packages/database/src/index.ts"),
      "@issuepilot/github": resolve(workspaceRoot, "packages/github/src/index.ts")
    }
  }
});
