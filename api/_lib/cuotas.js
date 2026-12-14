import { DIA_LIMITE_PAGO, addDays, periodoOf, periodosEntre, today } from "./periodo.js";
import { vistaPromos } from "./promos.js";

/** `planes` (opcional): Map de mapaPlanes() para adjuntar { id, nombre, color, precio } del plan. */
export function toMember(doc, planes) {
  const { _id, planId, demo: _demo, promos, ...rest } = doc;
  const id = planId ? planId.toString() : null;
  return {
    id: _id.toString(),
    ...rest,
    planId: id,
    promos: vistaPromos(promos, planes),
    ...(planes && { plan: (id && planes.get(id)) || null }),
  };
}

/**
 * Plan que rige un mes (ObjectId): el de la promo si el mes cae dentro de una; el siguiente si es
 * posterior a una promo todavía no aplicada; si no, el plan actual. Misma regla que cuotaDelMes.
 */
export function planDelMes(member, periodo) {
  const promos = member.promos ?? [];
  const promo = promos.find((p) => p.desde <= periodo && periodo <= p.hasta);
  if (promo) return promo.planId;
  const enCurso = promos.find((p) => !p.aplicada);
  if (enCurso && periodo > enCurso.hasta) return enCurso.planSiguienteId;
  return member.planId ?? null;
}

/**
 * Plan de un pago para mostrar: { id, nombre, color }. Los pagos nuevos guardan el plan con el que
 * se pagaron (`pago.plan`); para los anteriores se deduce con planDelMes.
 */
export function planDelPago(pago, member, planes) {
  const id = String(pago.plan?.id ?? planDelMes(member, pago.periodo) ?? "");
  const actual = planes?.get(id);
  const nombre = pago.plan?.nombre ?? actual?.nombre ?? member.promos?.find((p) => String(p.planId) === id)?.nombre;
  return nombre ? { id, nombre, color: actual?.color ?? null } : null;
}

/**
 * Cuota de un mes: el precio de la promo si ese mes cae dentro de una; si no, la cuota del plan.
 * Para meses posteriores a una promo que todavía no se aplicó (pagos adelantados), el precio del
 * plan siguiente. `planes` (Map de mapaPlanes) solo hace falta para ese último caso.
 * Misma lógica en el front: src/lib/cuotas.js.
 */
export function cuotaDelMes(member, periodo, planes) {
  const promos = member.promos ?? [];
  const promo = promos.find((p) => p.desde <= periodo && periodo <= p.hasta);
  if (promo) return promo.precio;
  const enCurso = promos.find((p) => !p.aplicada);
  if (enCurso && periodo > enCurso.hasta) {
    const siguiente = planes?.get(String(enCurso.planSiguienteId));
    if (siguiente) return siguiente.precio;
  }
  return member.cuotaMensual;
}

export function toPayment(doc) {
  const { _id, memberId, ...rest } = doc;
  return { id: _id.toString(), memberId: memberId.toString(), ...rest };
}

/** Devuelve Map<memberIdString, Map<periodo, pago>> con los pagos hasta `hasta` inclusive. */
export async function pagosPorMiembro(payments, memberIds, hasta) {
  const map = new Map(memberIds.map((id) => [id.toString(), new Map()]));
  if (!memberIds.length) return map;
  const cursor = payments.find({ memberId: { $in: memberIds }, periodo: { $lte: hasta } });
  for await (const p of cursor) map.get(p.memberId.toString())?.set(p.periodo, p);
  return map;
}

/**
 * Estado de cuota de un usuario visto desde `periodo`.
 * - al_dia:    no debe ningún mes entre su alta y `periodo`.
 * - pendiente: solo debe meses que todavía no vencieron.
 * - moroso:    debe al menos un mes vencido (ver `vencimiento`).
 * - no_aplica: `periodo` es anterior a su alta. inactivo: dado de baja.
 */
export function estadoCuota(member, pagos, periodo, { now = new Date(), planes } = {}) {
  const cuota = cuotaDelMes(member, periodo, planes);
  const pago = pagos.get(periodo) ?? null;
  const pagoDelMes = pago ? toPayment(pago) : null;

  if (member.estado !== "activo") return { estado: "inactivo", mesesAdeudados: 0, deudaEstimada: 0, cuotaDelMes: cuota, pagoDelMes };

  const alta = periodoOf(member.fechaAlta);
  if (periodo < alta) return { estado: "no_aplica", mesesAdeudados: 0, deudaEstimada: 0, cuotaDelMes: cuota, pagoDelMes };

  const hoy = today(now);
  // Cada mes vence el día DIA_LIMITE_PAGO. El mes de alta vence, como mínimo,
  // DIA_LIMITE_PAGO días después de la inscripción (quien se inscribe el 29 no nace moroso).
  const vencimiento = (p) => {
    const base = `${p}-${String(DIA_LIMITE_PAGO).padStart(2, "0")}`;
    if (p !== alta) return base;
    const desdeAlta = addDays(member.fechaAlta, DIA_LIMITE_PAGO);
    return desdeAlta > base ? desdeAlta : base;
  };
  const vencido = (p) => hoy > vencimiento(p);

  const impagos = periodosEntre(alta, periodo).filter((p) => !pagos.has(p));
  const estado = !impagos.length ? "al_dia" : impagos.some(vencido) ? "moroso" : "pendiente";

  return {
    estado,
    mesesAdeudados: impagos.length,
    // Cada mes adeudado con su precio (los meses de promo, al precio de la promo).
    deudaEstimada: Math.round(impagos.reduce((s, p) => s + cuotaDelMes(member, p, planes), 0) * 100) / 100,
    cuotaDelMes: cuota,
    pagoDelMes,
  };
}
