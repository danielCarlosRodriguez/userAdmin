import { HttpError } from "./http.js";

export function toPlan(doc, usuarios) {
  const { _id, nombreKey: _k, ...rest } = doc;
  return { id: _id.toString(), ...rest, ...(usuarios !== undefined && { usuarios }) };
}

/** Map<planIdString, { id, nombre, color, precio }> para adjuntar el plan a cada usuario. */
export async function mapaPlanes(plans) {
  const docs = await plans.find({}, { projection: { nombre: 1, color: 1, precio: 1, activo: 1 } }).toArray();
  return new Map(docs.map((p) => [p._id.toString(), { id: p._id.toString(), nombre: p.nombre, color: p.color, precio: p.precio, activo: p.activo }]));
}

/**
 * Busca el plan a asignar. Un plan archivado no se puede asignar,
 * salvo que el usuario ya lo tenga (`planActual`), para poder editar sus otros datos.
 */
export async function planAsignable(plans, planId, planActual) {
  const plan = await plans.findOne({ _id: planId });
  if (!plan) throw new HttpError(422, "Datos inválidos", { planId: "Ese plan no existe" });
  if (plan.activo === false && planActual?.toString() !== planId.toString()) {
    throw new HttpError(422, "Datos inválidos", { planId: "Ese plan está archivado: no se puede asignar" });
  }
  return plan;
}
