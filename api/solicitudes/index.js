import { getCollections } from "../_lib/db.js";
import { handler, HttpError, json, searchParams } from "../_lib/http.js";
import { mapaPlanes } from "../_lib/planes.js";

const ESTADOS = ["pendiente", "aprobada", "descartada"];

/** Formato de la API. `yaExiste`: ya hay un usuario con ese documento (no se puede aprobar). */
export function toSolicitud(doc, planes, documentosExistentes) {
  const { _id, planId, memberId, ip: _ip, ...rest } = doc;
  const id = planId?.toString() ?? null;
  return {
    id: _id.toString(),
    ...rest,
    planId: id,
    plan: (id && planes?.get(id)) || null,
    memberId: memberId?.toString() ?? null,
    ...(documentosExistentes && { yaExiste: documentosExistentes.has(doc.documento) }),
  };
}

/**
 * GET /api/solicitudes?estado=pendiente|aprobada|descartada
 * Solicitudes del formulario público, las más nuevas primero, y cuántas hay pendientes (para el menú).
 */
export const GET = handler(async (request) => {
  const params = searchParams(request);
  const { solicitudes, members, plans } = await getCollections();
  // ?conteo=1: solo cuántas hay pendientes (el contador del menú).
  if (params.get("conteo")) return json({ pendientes: await solicitudes.countDocuments({ estado: "pendiente" }) });

  const estado = params.get("estado") || "pendiente";
  if (!ESTADOS.includes(estado)) throw new HttpError(400, "Estado inválido");
  const [docs, pendientes, planes] = await Promise.all([
    solicitudes.find({ estado }).sort({ createdAt: -1 }).limit(200).toArray(),
    solicitudes.countDocuments({ estado: "pendiente" }),
    mapaPlanes(plans),
  ]);
  const existentes =
    estado === "pendiente"
      ? new Set((await members.find({ documento: { $in: docs.map((d) => d.documento) } }, { projection: { documento: 1 } }).toArray()).map((m) => m.documento))
      : null;
  return json({ items: docs.map((d) => toSolicitud(d, planes, existentes)), pendientes });
});
