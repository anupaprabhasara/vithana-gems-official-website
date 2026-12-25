import path from "node:path";
import { defineConfig } from "vitest/config";

const suite = (name: string) => ({
  extends: true as const,
  test: {
    name,
    include: [`tests/${name}/**/*.test.{ts,tsx}`],
    setupFiles: ["./tests/setup/no-production.ts"],
  },
});

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: { projects: [suite("unit"), suite("integration")] },
});
