import { getCollections } from "../_lib/db.js";
import { handler, HttpError, json, lastPathSegment, parseObjectId, readJson } from "../_lib/http.js";
import { validateMember } from "../_lib/validate.js";
import { crearMiembro } from "../_lib/miembros.js";

/**
 * PATCH /api/solicitudes/:id
 *   { accion: "aprobar", planId?, fechaAlta? } → crea el usuario (como el alta del panel) y la marca aprobada.
 *     planId: por defecto, el que eligió el cliente. fechaAlta: por defecto, hoy.
 *   { accion: "descartar" } → la marca descartada (no crea nada).
 */
export const PATCH = handler(async (request, { staff }) => {
  const _id = parseObjectId(lastPathSegment(request));
  const body = await readJson(request);
  if (!["aprobar", "descartar"].includes(body.accion)) throw new HttpError(400, "Acción inválida");

  const { solicitudes, members, plans } = await getCollections();
  const sol = await solicitudes.findOne({ _id });
  if (!sol) throw new HttpError(404, "Solicitud no encontrada");
  if (sol.estado !== "pendiente") throw new HttpError(409, `Esta solicitud ya fue ${sol.estado}`);

  const resuelta = { resueltaPor: { id: staff._id, nombre: staff.nombre, email: staff.email }, resueltaAt: new Date() };

  if (body.accion === "descartar") {
    await solicitudes.updateOne({ _id, estado: "pendiente" }, { $set: { estado: "descartada", ...resuelta } });
    return json({ ok: true });
  }

  const data = validateMember({
    nombre: sol.nombre,
    apellido: sol.apellido,
    documento: sol.documento,
    email: sol.email,
    telefono: sol.telefono,
    fechaNacimiento: sol.fechaNacimiento,
    notas: sol.comentario ? `Comentario al inscribirse: ${sol.comentario}` : null,
    planId: body.planId || sol.planId?.toString(),
    fechaAlta: body.fechaAlta,
  });
  // Si ya existe un usuario con ese documento, el índice único responde 409.
  const member = await crearMiembro({ members, plans }, data);
  await solicitudes.updateOne({ _id }, { $set: { estado: "aprobada", memberId: member._id, ...resuelta } });
  return json({ ok: true, memberId: member._id.toString() });
});
