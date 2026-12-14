import { HttpError } from "./http.js";

/**
 * Un plan vence (es una promo) solo si tiene duración Y plan siguiente.
 * Los planes guardados con duración pero sin plan siguiente se muestran como "sin vencimiento".
 */
export const esPromo = (plan) => Boolean(plan?.duracionMeses && plan?.planSiguienteId);

export function toPlan(doc, usuarios) {
  const { _id, nombreKey: _k, duracionMeses: _d, planSiguienteId, ...rest } = doc;
  const promo = esPromo(doc);
  return {
    id: _id.toString(),
    ...rest,
    duracionMeses: promo ? doc.duracionMeses : null,
    planSiguienteId: promo ? planSiguienteId.toString() : null,
    ...(usuarios !== undefined && { usuarios }),
  };
}

/** Map<planIdString, { id, nombre, color, precio, activo }> para adjuntar el plan a cada usuario. */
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

/**
 * Reglas de las promos, para que no haya cadenas ni ciclos:
 * - el plan siguiente existe, está activo, no es el mismo plan y no vence (no es otra promo);
 * - un plan que es el "siguiente" de alguna promo no puede pasar a ser promo.
 * `selfId`: el plan que se edita (null al crear).
 */
export async function validarPromo(plans, data, selfId = null) {
  if (!data.planSiguienteId) return;
  const invalido = (msg) => new HttpError(422, "Datos inválidos", { planSiguienteId: msg });
  if (selfId && data.planSiguienteId.equals(selfId)) throw invalido("Tiene que pasar a otro plan");
  const siguiente = await plans.findOne({ _id: data.planSiguienteId });
  if (!siguiente) throw invalido("Ese plan no existe");
  if (siguiente.activo === false) throw invalido("Ese plan está archivado");
  if (esPromo(siguiente)) throw invalido("Tiene que pasar a un plan sin vencimiento");
  if (selfId) {
    const apuntan = await plans.find({ planSiguienteId: selfId }, { projection: { nombre: 1 } }).toArray();
    const promos = apuntan.filter(esPromo);
    if (promos.length) {
      throw invalido(`No puede vencer: ${promos.map((p) => `"${p.nombre}"`).join(", ")} pasa a este plan al terminar`);
    }
  }
}
