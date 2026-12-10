import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  base: "./",
  plugins: [react(), tailwind()],
  build: {
    license: { fileName: "THIRD-PARTY-LICENSES.md" },
    rollupOptions: {
      output: {
        manualChunks: {
          charts: ["chart.js", "react-chartjs-2"],
          storage: ["dexie"],
        },
      },
    },
  },
});
