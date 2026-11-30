import { handler, json } from "../_lib/http.js";
import { clearedCookie } from "../_lib/auth.js";

/** POST /api/auth/logout — borra la cookie de sesión */
export const POST = handler(
  async () => {
    const res = json({ authenticated: false });
    res.headers.append("Set-Cookie", clearedCookie());
    return res;
  },
  { public: true },
);
