import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // En desarrollo, /api lo atiende scripts/dev-api.js (npm run dev:api)
    proxy: { "/api": `http://localhost:${process.env.API_PORT || 3001}` },
  },
});
