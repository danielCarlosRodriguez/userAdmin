import { getCollections } from "../_lib/db.js";
import { handler, HttpError, json, lastPathSegment, readJson } from "../_lib/http.js";
import {
  SESSION_HOURS,
  clearedCookie,
  createSessionToken,
  emailKey,
  googleClientId,
  ownerEmail,
  sessionCookie,
  sessionStaff,
} from "../_lib/auth.js";
import { verificarTokenGoogle } from "../_lib/google.js";
import { toStaff } from "../_lib/staff.js";

// Las rutas de /api/auth están juntas en un solo archivo para no pasar el límite de
// funciones del plan gratuito de Vercel (12 por deploy). Las URLs son las mismas de siempre.

/**
 * GET /api/auth/me — el front lo usa al cargar: si hay sesión, quién es y su rol.
 * También devuelve el Client ID de Google (es público) para dibujar el botón de login.
 */
async function me(request) {
  const staff = await sessionStaff(request);
  return json({
    authenticated: Boolean(staff),
    user: staff ? toStaff(staff) : null,
    googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || null,
  });
}

/**
 * POST /api/auth/google  { credential } → cookie de sesión httpOnly
 * `credential` es el ID token que devuelve el botón "Ingresar con Google".
 * Solo entran las cuentas que un administrador agregó al equipo, y el dueño (ADMIN_EMAIL).
 */
const google = async (request) => {
  const { credential } = await readJson(request);
  const perfil = await verificarTokenGoogle(credential, googleClientId());
  const key = emailKey(perfil.email);
  const owner = ownerEmail();
  const esDueno = Boolean(owner) && key === emailKey(owner);
  const { staff } = await getCollections();
  const now = new Date();

  // El dueño siempre entra como administrador: se crea la primera vez y no se puede bloquear.
  if (esDueno) {
    await staff.updateOne(
      { emailKey: key },
      {
        $set: { rol: "admin", activo: true },
        $setOnInsert: { email: perfil.email, emailKey: key, nombre: null, sv: 0, createdAt: now },
      },
      { upsert: true },
    );
  }

  const doc = await staff.findOne({ emailKey: key });
  if (!doc || !doc.activo) {
    throw new HttpError(403, `La cuenta ${perfil.email} no tiene acceso. Pedile a un administrador que te agregue al equipo.`);
  }

  const actualizado = await staff.findOneAndUpdate(
    { _id: doc._id },
    {
      $set: {
        nombre: doc.nombre || perfil.nombre, // el nombre que puso el administrador tiene prioridad
        foto: perfil.foto,
        googleId: perfil.googleId,
        ultimoAcceso: now,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );

  const res = json({ authenticated: true, user: toStaff(actualizado), expiresInHours: SESSION_HOURS });
  res.headers.append("Set-Cookie", sessionCookie(createSessionToken(actualizado)));
  return res;
};

/** POST /api/auth/logout — borra la cookie de sesión */
async function logout() {
  const res = json({ authenticated: false });
  res.headers.append("Set-Cookie", clearedCookie());
  return res;
}

const RUTAS = {
  GET: { me },
  POST: { google, logout },
};

function despachar(metodo) {
  return handler(
    async (request, ctx) => {
      const fn = RUTAS[metodo][lastPathSegment(request)];
      if (!fn) throw new HttpError(404, "Ruta no encontrada");
      return fn(request, ctx);
    },
    { public: true },
  );
}

export const GET = despachar("GET");
export const POST = despachar("POST");
