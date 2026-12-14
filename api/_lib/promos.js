import { addMonths, currentPeriodo, periodoOf } from "./periodo.js";
import { esPromo, mapaPlanes } from "./planes.js";

/*
  Promos: un plan con duración (ej. "Promo 50%": $600 por 6 meses) que al terminar pasa a otro plan (ej. "Normal").

  Al asignarle a un usuario un plan promo se le guarda una copia en `member.promos`:
    { planId, nombre, precio, desde: "YYYY-MM", hasta: "YYYY-MM", planSiguienteId, aplicada }
  - desde..hasta (inclusive) son los meses que paga el precio de la promo.
  - aplicada=false mientras sigue en la promo. Cuando pasa `hasta`, aplicarVencimientos() le cambia
    el plan al siguiente y la marca aplicada=true. Queda guardada como historial: los meses de la
    promo se siguen calculando a su precio (por ejemplo, si los debe).
  Si después se cambia la duración del plan promo, solo afecta a las próximas asignaciones.
*/

/** Promo para un usuario que empieza el plan en el mes `desde` (null si el plan no vence). */
export function nuevaPromo(plan, desde) {
  if (!esPromo(plan)) return null;
  return {
    planId: plan._id,
    nombre: plan.nombre,
    precio: plan.precio,
    desde,
    hasta: addMonths(desde, plan.duracionMeses - 1),
    planSiguienteId: plan.planSiguienteId,
    aplicada: false,
  };
}

/**
 * Promos del usuario al cambiarle el plan a mano (de `planActualId` a `plan`) en el mes actual:
 * la promo en curso se corta en el mes anterior (o se descarta si todavía no había empezado)
 * y, si el plan nuevo es una promo, arranca este mes (o en el mes de alta, si es posterior).
 */
export function promosAlCambiarPlan(member, plan, ahora = currentPeriodo()) {
  const promos = (member.promos ?? [])
    .map((p) => {
      if (p.aplicada) return p;
      const hasta = addMonths(ahora, -1) < p.hasta ? addMonths(ahora, -1) : p.hasta;
      return hasta < p.desde ? null : { ...p, hasta, aplicada: true };
    })
    .filter(Boolean);
  const alta = periodoOf(member.fechaAlta);
  const promo = nuevaPromo(plan, alta > ahora ? alta : ahora);
  return promo ? [...promos, promo] : promos;
}

/**
 * Si cambia la fecha de alta y la promo en curso arrancaba en el mes de alta, se corre junto con ella
 * (por ejemplo, al corregir una fecha mal cargada).
 */
export function promosAlCambiarAlta(member, fechaAltaNueva) {
  const altaVieja = periodoOf(member.fechaAlta);
  const altaNueva = periodoOf(fechaAltaNueva);
  if (altaVieja === altaNueva || !member.promos?.length) return member.promos;
  return member.promos.map((p) => {
    if (p.aplicada || p.desde !== altaVieja) return p;
    const meses = (Number(p.hasta.slice(0, 4)) - Number(p.desde.slice(0, 4))) * 12 + (Number(p.hasta.slice(5)) - Number(p.desde.slice(5)));
    return { ...p, desde: altaNueva, hasta: addMonths(altaNueva, meses) };
  });
}

/**
 * Pasa al plan siguiente a los usuarios cuya promo ya terminó (hasta < mes actual).
 * Se llama al principio de los endpoints que muestran cuotas: no hace falta un proceso programado.
 * Es una consulta indexada que casi siempre no encuentra nada.
 */
export async function aplicarVencimientos({ members, plans }, ahora = currentPeriodo()) {
  const vencidos = await members
    .find({ promos: { $elemMatch: { aplicada: false, hasta: { $lt: ahora } } } }, { projection: { planId: 1, promos: 1 } })
    .toArray();
  if (!vencidos.length) return 0;

  const planes = await mapaPlanes(plans);
  for (const m of vencidos) {
    const promo = m.promos.find((p) => !p.aplicada);
    const siguiente = planes.get(String(promo.planSiguienteId));
    const set = { "promos.$[p].aplicada": true, updatedAt: new Date() };
    // Si el usuario sigue en el plan de la promo, pasa al siguiente. Si el plan siguiente ya no
    // existe, se queda en el que está (pero la promo se cierra igual).
    if (siguiente && m.planId?.equals(promo.planId)) {
      set.planId = promo.planSiguienteId;
      set.cuotaMensual = siguiente.precio;
    }
    await members.updateOne({ _id: m._id }, { $set: set }, { arrayFilters: [{ "p.aplicada": false }] });
  }
  return vencidos.length;
}

/** Formato de la API: agrega nombre y precio del plan siguiente (para mostrar "después pasa a Normal, $1200"). */
export function vistaPromos(promos, planes) {
  return (promos ?? []).map(({ planId, planSiguienteId, ...p }) => {
    const sig = planes?.get(String(planSiguienteId));
    return {
      ...p,
      planId: planId.toString(),
      planSiguiente: sig ? { id: sig.id, nombre: sig.nombre, precio: sig.precio } : { id: String(planSiguienteId), nombre: null, precio: null },
    };
  });
}
