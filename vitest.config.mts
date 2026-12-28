import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // Next.js provides this one; it only stops server code from reaching the browser.
      "server-only": path.resolve(import.meta.dirname, "tests/server-only.ts"),
    } },
  test: { include: ["tests/**/*.test.ts"], environment: "node" },
});
