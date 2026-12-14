import { periodoOf } from "./periodo.js";
import { planAsignable } from "./planes.js";
import { nuevaPromo } from "./promos.js";

/**
 * Crea un usuario (cliente) a partir de datos ya validados con validateMember().
 * La usan el alta del panel (POST /api/members) y la aprobación de solicitudes web.
 * El índice único de documento frena duplicados → 409 "Ya existe un usuario con ese documento".
 */
export async function crearMiembro({ members, plans }, data) {
  const plan = await planAsignable(plans, data.planId);
  const now = new Date();
  // Si el plan es una promo, arranca el mes de alta (ej. 6 meses a $600 y después pasa a Normal).
  const promo = nuevaPromo(plan, periodoOf(data.fechaAlta));
  const doc = {
    email: null,
    telefono: null,
    fechaNacimiento: null,
    notas: null,
    ...data,
    cuotaMensual: plan.precio, // la cuota la fija el plan
    promos: promo ? [promo] : [],
    estado: "activo",
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await members.insertOne(doc);
  return { _id: insertedId, ...doc };
}
