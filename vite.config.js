import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// base "./" so the built site works from any folder (e.g. GitHub Pages /secret-santa/)
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  server: { port: 5175, host: "127.0.0.1" },
});
