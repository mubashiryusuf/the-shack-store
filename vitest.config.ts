import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    // One in-memory mongod per test file; run files sequentially to keep resource use predictable.
    fileParallelism: false,
    // The first run downloads a mongod binary.
    hookTimeout: 600_000,
    testTimeout: 60_000,
  },
});
