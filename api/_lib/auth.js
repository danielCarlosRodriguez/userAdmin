import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE_NAME = "ua_session";
export const SESSION_HOURS = 12;
export const MAX_INTENTOS = 5; // intentos fallidos permitidos por IP…
export const VENTANA_MIN = 15; // …dentro de esta ventana de minutos

const sha256 = (s) => createHash("sha256").update(s).digest();
const b64url = (buf) => Buffer.from(buf).toString("base64url");

function config() {
  const password = process.env.ADMIN_PASSWORD;
  const secret = process.env.SESSION_SECRET;
  if (!password || !secret) throw new Error("Faltan ADMIN_PASSWORD o SESSION_SECRET en las variables de entorno");
  if (secret.length < 32) throw new Error("SESSION_SECRET debe tener al menos 32 caracteres");
  return { password, secret };
}

// Huella de la contraseña: si se cambia ADMIN_PASSWORD, todas las sesiones previas dejan de valer.
const passwordVersion = (password) => b64url(sha256(`pv:${password}`)).slice(0, 12);

/** Compara en tiempo constante (hasheando ambos lados para igualar longitudes). */
export function passwordOk(candidate) {
  const { password } = config();
  if (typeof candidate !== "string" || !candidate) return false;
  return timingSafeEqual(sha256(candidate), sha256(password));
}

export function createSessionToken(now = Date.now()) {
  const { password, secret } = config();
  const payload = b64url(JSON.stringify({ exp: now + SESSION_HOURS * 3600_000, pv: passwordVersion(password) }));
  const sig = b64url(createHmac("sha256", secret).update(payload).digest());
  return `${payload}.${sig}`;
}

export function verifySessionToken(token, now = Date.now()) {
  if (typeof token !== "string") return null;
  const { password, secret } = config();
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", secret).update(payload).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof data.exp !== "number" || data.exp <= now) return null;
    if (data.pv !== passwordVersion(password)) return null;
    return data;
  } catch {
    return null;
  }
}

export function readCookie(request, name = COOKIE_NAME) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

// httpOnly: el JS del navegador no la puede leer. SameSite=Strict: no viaja en requests de otros sitios (CSRF).
// Secure: solo por HTTPS (los navegadores aceptan también http://localhost).
export function sessionCookie(token) {
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_HOURS * 3600}`;
}

export function clearedCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

export function isAuthenticated(request) {
  return Boolean(verifySessionToken(readCookie(request)));
}

export function clientIp(request) {
  const fwd = request.headers.get("x-forwarded-for");
  return (fwd && fwd.split(",")[0].trim()) || request.headers.get("x-real-ip") || "local";
}
