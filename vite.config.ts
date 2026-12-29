import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  publicDir: "public",
  build: {
    outDir: "dist",
    sourcemap: false,
    target: "es2022",
    chunkSizeWarningLimit: 1800,
  },
  optimizeDeps: {
    exclude: ["@remotion/web-renderer", "mediabunny"],
  },
  server: {
    port: 5173,
  },
});
