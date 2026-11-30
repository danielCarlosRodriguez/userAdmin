import { DIA_LIMITE_PAGO, addDays, periodoOf, periodosEntre, today } from "./periodo.js";

/** `planes` (opcional): Map de mapaPlanes() para adjuntar { id, nombre, color, precio } del plan. */
export function toMember(doc, planes) {
  const { _id, planId, demo: _demo, ...rest } = doc;
  const id = planId ? planId.toString() : null;
  return { id: _id.toString(), ...rest, planId: id, ...(planes && { plan: (id && planes.get(id)) || null }) };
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
export function estadoCuota(member, pagos, periodo, now = new Date()) {
  const pago = pagos.get(periodo) ?? null;
  const pagoDelMes = pago ? toPayment(pago) : null;

  if (member.estado !== "activo") return { estado: "inactivo", mesesAdeudados: 0, deudaEstimada: 0, pagoDelMes };

  const alta = periodoOf(member.fechaAlta);
  if (periodo < alta) return { estado: "no_aplica", mesesAdeudados: 0, deudaEstimada: 0, pagoDelMes };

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
    deudaEstimada: Math.round(impagos.length * member.cuotaMensual * 100) / 100,
    pagoDelMes,
  };
}
