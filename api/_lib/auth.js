import { createHmac, timingSafeEqual } from "node:crypto";
import { ObjectId } from "mongodb";
import { getCollections } from "./db.js";

export const COOKIE_NAME = "ua_session";
export const SESSION_HOURS = 12;

const b64url = (buf) => Buffer.from(buf).toString("base64url");

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("Falta SESSION_SECRET en las variables de entorno");
  if (s.length < 32) throw new Error("SESSION_SECRET debe tener al menos 32 caracteres");
  return s;
}

/** Client ID de Google (es público: el front también lo usa para dibujar el botón). */
export function googleClientId() {
  const id = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!id) throw new Error("Falta GOOGLE_CLIENT_ID en las variables de entorno");
  return id;
}

/**
 * Email del dueño (ADMIN_EMAIL): siempre entra como administrador y no se puede
 * desactivar ni cambiar de rol desde el panel. Así nadie queda afuera.
 */
export function ownerEmail() {
  return process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;
}

/**
 * Clave para comparar emails. En Gmail los puntos y lo que va después de "+" no
 * cuentan (juan.perez@gmail.com = juanperez@gmail.com), y así lo cargue como lo cargue
 * el administrador, coincide con el que devuelve Google.
 */
export function emailKey(email) {
  const [local, dominio] = email.trim().toLowerCase().split("@");
  if (dominio === "gmail.com" || dominio === "googlemail.com") {
    return `${local.split("+")[0].replace(/\./g, "")}@gmail.com`;
  }
  return `${local}@${dominio}`;
}

/** sid: id del integrante del equipo. sv: versión de sesión (al desactivarlo sube y corta sus sesiones). */
export function createSessionToken(staff, now = Date.now()) {
  const payload = b64url(JSON.stringify({ sid: staff._id.toString(), sv: staff.sv ?? 0, exp: now + SESSION_HOURS * 3600_000 }));
  const sig = b64url(createHmac("sha256", secret()).update(payload).digest());
  return `${payload}.${sig}`;
}

export function verifySessionToken(token, now = Date.now()) {
  if (typeof token !== "string") return null;
  const key = secret();
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", key).update(payload).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof data.exp !== "number" || data.exp <= now) return null;
    if (typeof data.sid !== "string" || !/^[a-f\d]{24}$/i.test(data.sid)) return null;
    return data;
  } catch {
    return null;
  }
}

/**
 * Integrante del equipo dueño de la sesión, o null. Se lee de la base en cada request:
 * si un administrador le cambia el rol o lo desactiva, rige desde el request siguiente.
 */
export async function sessionStaff(request) {
  const data = verifySessionToken(readCookie(request));
  if (!data) return null;
  const { staff } = await getCollections();
  const doc = await staff.findOne({ _id: new ObjectId(data.sid), activo: true });
  if (!doc || (doc.sv ?? 0) !== data.sv) return null;
  return doc;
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
