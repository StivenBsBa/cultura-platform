import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    globals: true,
    coverage: { include: ["lib/**/*.ts", "app/api/**/route.ts", "components/**/*.tsx"] },
  },
  resolve: {
    alias: {
      "server-only": "next/dist/compiled/server-only/empty.js",
      "@": new URL("./", import.meta.url).pathname,
    },
  },
});
