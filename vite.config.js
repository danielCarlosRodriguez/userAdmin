import { spawn } from "node:child_process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const API_PORT = process.env.API_PORT || 3001;

/**
 * En desarrollo, `npm run dev` levanta también la API local (scripts/dev-api.js).
 * - Se levanta una sola vez por proceso: los reinicios de Vite (al cambiar esta config) no la tocan.
 * - Se apaga cuando termina Vite (Ctrl+C).
 * - Si la API ya está corriendo aparte (`npm run dev:api`), dev-api.js lo detecta y se usa esa.
 */
const CHILD_KEY = Symbol.for("useradmin.apiLocal");

function apiLocal() {
  return {
    name: "useradmin-api-local",
    apply: "serve",
    configureServer() {
      const actual = globalThis[CHILD_KEY];
      if (actual && actual.exitCode === null) return; // ya está corriendo
      const child = spawn(process.execPath, ["--watch-path=api", "scripts/dev-api.js"], {
        stdio: "inherit",
        env: { ...process.env, API_PORT: String(API_PORT) },
      });
      globalThis[CHILD_KEY] = child;
      process.once("exit", () => child.exitCode === null && child.kill());
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), apiLocal()],
  server: {
    proxy: { "/api": `http://localhost:${API_PORT}` },
  },
});
