import { handler, json } from "../_lib/http.js";
import { isAuthenticated } from "../_lib/auth.js";

/** GET /api/auth/me — el front lo usa al cargar para saber si mostrar el login */
export const GET = handler(async (request) => json({ authenticated: isAuthenticated(request) }), { public: true });
