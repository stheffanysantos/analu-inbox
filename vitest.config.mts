import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // mesmo atalho do tsconfig: "@/..." aponta para "src/..."
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "jsdom", // navegador simulado
    setupFiles: ["./src/test/setup.ts"],
  },
});
