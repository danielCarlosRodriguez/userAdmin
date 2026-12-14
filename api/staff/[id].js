import { getCollections } from "../_lib/db.js";
import { handler, HttpError, json, lastPathSegment, parseObjectId, readJson } from "../_lib/http.js";
import { validateStaff } from "../_lib/validate.js";
import { toStaff } from "../_lib/staff.js";

/**
 * Busca al integrante y aplica los frenos que evitan quedarse sin acceso:
 * nadie cambia su propio rol ni se desactiva, y el dueño (ADMIN_EMAIL) no se toca.
 */
async function integranteModificable(staff, _id, yo, { soloNombre }) {
  const doc = await staff.findOne({ _id });
  if (!doc) throw new HttpError(404, "Integrante no encontrado");
  if (soloNombre) return doc;
  if (toStaff(doc).dueno) throw new HttpError(409, "El dueño de la cuenta siempre es administrador: no se puede cambiar ni quitar.");
  if (doc._id.equals(yo._id)) throw new HttpError(409, "No podés cambiar tu propio rol ni quitarte el acceso. Pedíselo a otro administrador.");
  return doc;
}

/** PATCH /api/staff/:id  { nombre?, rol?, activo? } — desactivar ({ activo: false }) corta sus sesiones abiertas. */
export const PATCH = handler(
  async (request, { staff: yo }) => {
    const _id = parseObjectId(lastPathSegment(request));
    const data = validateStaff(await readJson(request), { partial: true });
    const { staff } = await getCollections();
    await integranteModificable(staff, _id, yo, { soloNombre: Object.keys(data).every((k) => k === "nombre") });

    const update = { $set: { ...data, updatedAt: new Date() } };
    if (data.activo === false) update.$inc = { sv: 1 };
    const updated = await staff.findOneAndUpdate({ _id }, update, { returnDocument: "after" });
    if (!updated) throw new HttpError(404, "Integrante no encontrado");
    return json(toStaff(updated));
  },
  { roles: ["admin"] },
);

/** DELETE /api/staff/:id — quita a la persona del equipo (sus sesiones dejan de valer). */
export const DELETE = handler(
  async (request, { staff: yo }) => {
    const _id = parseObjectId(lastPathSegment(request));
    const { staff } = await getCollections();
    await integranteModificable(staff, _id, yo, { soloNombre: false });
    const { deletedCount } = await staff.deleteOne({ _id });
    if (!deletedCount) throw new HttpError(404, "Integrante no encontrado");
    return json({ ok: true });
  },
  { roles: ["admin"] },
);
