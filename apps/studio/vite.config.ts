import { createRequire } from "node:module";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const require = createRequire(import.meta.url);

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "blockly/msg/en": require.resolve("blockly/msg/en"),
      "blockly/msg/fa": require.resolve("blockly/msg/fa"),
    },
  },
  clearScreen: false,
  build: {
    target: "es2022",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes("/node_modules/.pnpm/blockly@") ||
            id.includes("/node_modules/blockly/") ||
            id.includes("/node_modules/@blockly/") ||
            id.includes("/.pnpm/@blockly+")
          ) {
            return "blockly";
          }
          if (
            id.includes("/node_modules/.pnpm/react@") ||
            id.includes("/node_modules/.pnpm/react-dom@") ||
            id.includes("/node_modules/.pnpm/scheduler@") ||
            id.includes("/node_modules/react/") ||
            id.includes("/node_modules/react-dom/")
          ) {
            return "react";
          }
          if (id.includes("/src/locales/")) {
            return "locales";
          }
          return undefined;
        },
      },
    },
  },
  server: {
    strictPort: true,
    host: "127.0.0.1",
    port: 1420,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    css: false,
    testTimeout: 15000,
  },
});
