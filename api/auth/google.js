import { getCollections } from "../_lib/db.js";
import { handler, HttpError, json, readJson } from "../_lib/http.js";
import { SESSION_HOURS, createSessionToken, emailKey, googleClientId, ownerEmail, sessionCookie } from "../_lib/auth.js";
import { verificarTokenGoogle } from "../_lib/google.js";
import { toStaff } from "../_lib/staff.js";

/**
 * POST /api/auth/google  { credential } → cookie de sesión httpOnly
 * `credential` es el ID token que devuelve el botón "Ingresar con Google".
 * Solo entran las cuentas que un administrador agregó al equipo, y el dueño (ADMIN_EMAIL).
 */
export const POST = handler(
  async (request) => {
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
  },
  { public: true },
);
