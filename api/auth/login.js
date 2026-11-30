import { getCollections } from "../_lib/db.js";
import { handler, HttpError, json, readJson } from "../_lib/http.js";
import {
  MAX_INTENTOS,
  SESSION_HOURS,
  VENTANA_MIN,
  clientIp,
  createSessionToken,
  passwordOk,
  sessionCookie,
} from "../_lib/auth.js";

/** POST /api/auth/login  { password } → cookie de sesión httpOnly */
export const POST = handler(
  async (request) => {
    const { password } = await readJson(request);
    const ip = clientIp(request);
    const { loginAttempts } = await getCollections();

    const desde = new Date(Date.now() - VENTANA_MIN * 60_000);
    const fallidos = await loginAttempts.countDocuments({ ip, at: { $gte: desde } });
    if (fallidos >= MAX_INTENTOS) {
      throw new HttpError(429, `Demasiados intentos. Probá de nuevo en ${VENTANA_MIN} minutos.`);
    }

    if (!passwordOk(password)) {
      await loginAttempts.insertOne({ ip, at: new Date() });
      throw new HttpError(401, "Contraseña incorrecta");
    }

    await loginAttempts.deleteMany({ ip });
    const res = json({ authenticated: true, expiresInHours: SESSION_HOURS });
    res.headers.append("Set-Cookie", sessionCookie(createSessionToken()));
    return res;
  },
  { public: true },
);
