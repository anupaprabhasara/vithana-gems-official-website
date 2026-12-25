import path from "node:path";
import { defineConfig } from "vitest/config";

const suite = (name: string, globalSetup: string[] = []) => ({
  extends: true as const,
  test: {
    name,
    include: [`tests/${name}/**/*.test.{ts,tsx}`],
    globalSetup,
    setupFiles: ["./tests/setup/no-production.ts"],
    // Password hashing and drawing pictures are slow on a busy computer. No test
    // judges speed by these limits; they only end one that hangs.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // Tests act as the server, where this marker package is empty.
      "server-only": path.resolve(
        import.meta.dirname,
        "node_modules/server-only/empty.js",
      ),
    },
  },
  test: { projects: [suite("unit"), suite("integration", ["./tests/setup/mongo.ts"])] },
});
