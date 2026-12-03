import { defineConfig } from "vitest/config";

// I test del database girano su un Postgres 16 locale con uno shim di Supabase
// (tests/setup/shim.sql): vedi README. I file girano uno alla volta perché
// condividono lo stesso database.
export default defineConfig({
  resolve: {
    alias: { "@": import.meta.dirname },
  },
  test: {
    env: { URL_APP: "http://127.0.0.1:3000" },
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/setup/globale.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
