export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details; // errores por campo en validaciones (422)
  }
}

/**
 * Llama a la API propia (/api/...). Devuelve el JSON o lanza ApiError con el mensaje del servidor.
 * Un 401 fuera de /auth avisa a la app (evento "ua:unauthorized") para volver al login.
 */
export async function api(path, { method = "GET", body, signal } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: "same-origin",
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError(0, "No se pudo conectar con el servidor. Revisá tu conexión.");
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* respuesta sin cuerpo JSON */
  }

  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/auth/")) {
      window.dispatchEvent(new Event("ua:unauthorized"));
    }
    throw new ApiError(res.status, data?.error || "Ocurrió un error inesperado", data?.details);
  }
  return data;
}
