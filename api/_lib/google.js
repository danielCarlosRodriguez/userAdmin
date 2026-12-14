import { createPublicKey, verify } from "node:crypto";
import { HttpError } from "./http.js";

// Verifica el "ID token" que devuelve el botón de Google (Google Identity Services)
// con las claves públicas de Google, sin librerías externas.
// https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
const JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUERS = ["accounts.google.com", "https://accounts.google.com"];
const TOLERANCIA_S = 60; // diferencia de reloj aceptada con los servidores de Google

let cache = { keys: new Map(), exp: 0, at: 0 };

async function clavesGoogle({ forzar = false } = {}) {
  // Forzar se limita a una vez por minuto para no martillar a Google con tokens basura.
  if (cache.exp > Date.now() && !(forzar && Date.now() - cache.at > 60_000)) return cache.keys;
  const res = await fetch(JWKS_URL);
  if (!res.ok) throw new Error(`No se pudieron obtener las claves de Google (HTTP ${res.status})`);
  const { keys } = await res.json();
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get("cache-control") || "")?.[1]) || 3600;
  cache = {
    keys: new Map(keys.map((k) => [k.kid, createPublicKey({ key: k, format: "jwk" })])),
    exp: Date.now() + maxAge * 1000,
    at: Date.now(),
  };
  return cache.keys;
}

const decode = (part) => JSON.parse(Buffer.from(part, "base64url").toString());

/** Devuelve { email, nombre, foto, googleId } o lanza 401. */
export async function verificarTokenGoogle(idToken, clientId, now = Date.now()) {
  const invalido = () => new HttpError(401, "No se pudo verificar la cuenta de Google. Probá de nuevo.");
  if (typeof idToken !== "string") throw invalido();
  const [h, p, firma, ...resto] = idToken.split(".");
  if (!h || !p || !firma || resto.length) throw invalido();

  let header, payload;
  try {
    header = decode(h);
    payload = decode(p);
  } catch {
    throw invalido();
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string") throw invalido();

  // Google rota sus claves: si no conocemos el kid, se vuelven a pedir.
  const key = (await clavesGoogle()).get(header.kid) ?? (await clavesGoogle({ forzar: true })).get(header.kid);
  if (!key || !verify("RSA-SHA256", Buffer.from(`${h}.${p}`), key, Buffer.from(firma, "base64url"))) throw invalido();

  const ahora = now / 1000;
  if (!ISSUERS.includes(payload.iss) || payload.aud !== clientId) throw invalido();
  if (typeof payload.exp !== "number" || payload.exp + TOLERANCIA_S < ahora) throw invalido();
  if (typeof payload.email !== "string" || (payload.email_verified !== true && payload.email_verified !== "true")) {
    throw new HttpError(401, "Tu cuenta de Google no tiene el email verificado");
  }

  return {
    email: payload.email.toLowerCase(),
    nombre: typeof payload.name === "string" ? payload.name : null,
    foto: typeof payload.picture === "string" ? payload.picture : null,
    googleId: String(payload.sub),
  };
}
