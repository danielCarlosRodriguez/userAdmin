import { getCollections } from "../_lib/db.js";
import { handler, json, readJson } from "../_lib/http.js";
import { emailKey } from "../_lib/auth.js";
import { validateStaff } from "../_lib/validate.js";
import { toStaff } from "../_lib/staff.js";

/**
 * GET /api/staff — el equipo: quiénes pueden entrar al panel y con qué rol (activos primero).
 * El dueño (ADMIN_EMAIL) queda oculto: solo lo ve él mismo.
 */
export const GET = handler(
  async (_request, { staff: yo }) => {
    const { staff } = await getCollections();
    const docs = await staff.find().sort({ activo: -1, nombre: 1, email: 1 }).toArray();
    const veDueno = toStaff(yo).dueno;
    return json({ items: docs.map(toStaff).filter((p) => veDueno || !p.dueno) });
  },
  { roles: ["admin"] },
);

/** POST /api/staff  { email, nombre?, rol } — da acceso a una cuenta de Google. */
export const POST = handler(
  async (request, { staff: yo }) => {
    const data = validateStaff(await readJson(request));
    const now = new Date();
    const doc = {
      nombre: null,
      ...data,
      emailKey: emailKey(data.email),
      activo: true,
      sv: 0,
      foto: null,
      ultimoAcceso: null,
      agregadoPor: yo.email,
      createdAt: now,
      updatedAt: now,
    };
    const { staff } = await getCollections();
    // El índice único de emailKey frena duplicados → 409 "Esa persona ya está en el equipo".
    const { insertedId } = await staff.insertOne(doc);
    return json(toStaff({ _id: insertedId, ...doc }), 201);
  },
  { roles: ["admin"] },
);
