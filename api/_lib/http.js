import { ObjectId } from "mongodb";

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
  return "Registro duplicado";
}

// Envuelve un handler para traducir errores a respuestas JSON consistentes.
export function handler(fn) {
  return async (request) => {
    try {
      return await fn(request);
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

export function searchParams(request) {
  return new URL(request.url).searchParams;
}
