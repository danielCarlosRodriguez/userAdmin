import { handler, json } from "../_lib/http.js";
import { sessionStaff } from "../_lib/auth.js";
import { toStaff } from "../_lib/staff.js";

/**
 * GET /api/auth/me — el front lo usa al cargar: si hay sesión, quién es y su rol.
 * También devuelve el Client ID de Google (es público) para dibujar el botón de login.
 */
export const GET = handler(
  async (request) => {
    const staff = await sessionStaff(request);
    return json({
      authenticated: Boolean(staff),
      user: staff ? toStaff(staff) : null,
      googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || null,
    });
  },
  { public: true },
);
