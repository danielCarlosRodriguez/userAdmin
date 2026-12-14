import { ObjectId } from "mongodb";
import { sessionStaff } from "./auth.js";

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function readJson(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    throw new HttpError(400, "El cuerpo debe ser un JSON válido");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON");
  }
  return body;
}

function duplicateMessage(err) {
  const keys = Object.keys(err.keyPattern || {});
  if (keys.includes("documento")) return "Ya existe un usuario con ese documento";
  if (keys.includes("periodo")) return "Este mes ya está registrado para este usuario";
  if (keys.includes("emailKey")) return "Esa persona ya está en el equipo";
  return "Registro duplicado";
}

/**
 * Envuelve un handler: exige sesión (salvo { public: true }) y traduce errores a JSON.
 * Protegido por defecto, para que ningún endpoint nuevo quede abierto por olvido.
 * `roles` (ej. ["admin"]) limita quién puede usarlo: el resto recibe 403.
 * El handler recibe (request, { staff }): staff es el integrante del equipo logueado (null si es público).
 */
export function handler(fn, { public: isPublic = false, roles } = {}) {
  return async (request) => {
    try {
      let staff = null;
      if (!isPublic) {
        staff = await sessionStaff(request);
        if (!staff) throw new HttpError(401, "Sesión requerida");
        if (roles && !roles.includes(staff.rol)) throw new HttpError(403, "No tenés permiso para hacer esto");
      }
      return await fn(request, { staff });
    } catch (err) {
      if (err instanceof HttpError) {
        return json({ error: err.message, ...(err.details && { details: err.details }) }, err.status);
      }
      if (err?.code === 11000) return json({ error: duplicateMessage(err) }, 409);
      console.error(err);
      return json({ error: "Error interno del servidor" }, 500);
    }
  };
}

export function parseObjectId(value) {
  if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value)) {
    throw new HttpError(400, "ID inválido");
  }
  return new ObjectId(value);
}

export function lastPathSegment(request) {
  const parts = new URL(request.url).pathname.split("/").filter(Boolean);
  return decodeURIComponent(parts.at(-1) ?? "");
}

/** IP de quien hace el request (Vercel la manda en x-forwarded-for). */
export function clientIp(request) {
  const fwd = request.headers.get("x-forwarded-for");
  return (fwd && fwd.split(",")[0].trim()) || request.headers.get("x-real-ip") || "local";
}

export function searchParams(request) {
  return new URL(request.url).searchParams;
}
