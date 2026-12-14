// Servidor local que imita el ruteo de Vercel Functions para /api.
// Uso: npm run dev:api   (Vite redirige /api → este servidor vía proxy)
// Alternativa oficial: `npx vercel dev` (requiere login y vincular el proyecto).
import http from "node:http";
import { readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { Readable } from "node:stream";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const API_DIR = join(ROOT, "api");
const PORT = Number(process.env.API_PORT) || 3001;

for (const f of [".env.local", ".env"]) {
  if (existsSync(join(ROOT, f))) process.loadEnvFile(join(ROOT, f));
}

// Convierte api/members/[id].js → /^\/api\/members\/([^/]+)$/ (ignora archivos/carpetas con "_")
function buildRoutes(dir) {
  const routes = [];
  for (const name of readdirSync(dir)) {
    if (name.startsWith("_") || name.startsWith(".")) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      routes.push(...buildRoutes(full));
    } else if (name.endsWith(".js")) {
      const rel = relative(API_DIR, full).split(sep).join("/").replace(/\.js$/, "").replace(/(^|\/)index$/, "");
      const pattern = rel
        .split("/")
        .filter(Boolean)
        .map((seg) => (/^\[.+\]$/.test(seg) ? "[^/]+" : seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
        .join("/");
      const dynamic = /\[/.test(rel);
      routes.push({ file: full, regex: new RegExp(`^/api${pattern ? "/" + pattern : ""}/?$`), dynamic });
    }
  }
  // Las rutas estáticas tienen prioridad sobre las dinámicas, como en Vercel.
  return routes.sort((a, b) => a.dynamic - b.dynamic);
}

const routes = buildRoutes(API_DIR);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const route = routes.find((r) => r.regex.test(url.pathname));
  const started = Date.now();
  try {
    if (!route) {
      res.writeHead(404, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "Ruta no encontrada" }));
      return;
    }
    // `node --watch-path=api` reinicia el proceso ante cambios en /api.
    const mod = await import(pathToFileURL(route.file).href);
    const fn = mod[req.method];
    if (typeof fn !== "function") {
      res.writeHead(405, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "Método no permitido" }));
      return;
    }
    const hasBody = !["GET", "HEAD"].includes(req.method);
    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
      body: hasBody ? Readable.toWeb(req) : undefined,
      duplex: hasBody ? "half" : undefined,
    });
    const response = await fn(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Error interno del servidor" }));
  } finally {
    console.log(`${req.method} ${url.pathname}${url.search} → ${res.statusCode} (${Date.now() - started}ms)`);
  }
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    // Otra instancia ya atiende ese puerto (por ejemplo `npm run dev:api` en otra terminal): se usa esa.
    console.log(`API local: el puerto ${PORT} ya está en uso, se usa la API que ya está corriendo.`);
    process.exit(0);
  }
  throw err;
});

server.listen(PORT, () => {
  console.log(`API local en http://localhost:${PORT}`);
  const faltan = ["MONGODB_URI", "SESSION_SECRET", "GOOGLE_CLIENT_ID", "ADMIN_EMAIL"].filter((k) => !process.env[k]);
  if (faltan.length) console.warn(`⚠️  Faltan en .env: ${faltan.join(", ")}`);
});
