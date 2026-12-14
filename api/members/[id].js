import { getCollections } from "../_lib/db.js";
import { handler, HttpError, json, lastPathSegment, parseObjectId, readJson } from "../_lib/http.js";
import { validateMember } from "../_lib/validate.js";
import { currentPeriodo } from "../_lib/periodo.js";
import { estadoCuota, pagosPorMiembro, planDelPago, toMember, toPayment } from "../_lib/cuotas.js";
import { mapaPlanes, planAsignable } from "../_lib/planes.js";
import { aplicarVencimientos, promosAlCambiarAlta, promosAlCambiarPlan } from "../_lib/promos.js";

/** GET /api/members/:id — detalle + plan + estado de cuota del mes actual + historial de pagos */
export const GET = handler(async (request) => {
  const _id = parseObjectId(lastPathSegment(request));
  const { members, payments, plans } = await getCollections();
  await aplicarVencimientos({ members, plans });
  const member = await members.findOne({ _id });
  if (!member) throw new HttpError(404, "Usuario no encontrado");

  const periodo = currentPeriodo();
  const [pagosMap, historial, planes] = await Promise.all([
    pagosPorMiembro(payments, [_id], periodo),
    payments.find({ memberId: _id }).sort({ periodo: -1 }).toArray(),
    mapaPlanes(plans),
  ]);

  return json({
    ...toMember(member, planes),
    cuota: { periodo, ...estadoCuota(member, pagosMap.get(_id.toString()), periodo, { planes }) },
    pagos: historial.map((p) => ({ ...toPayment(p), plan: planDelPago(p, member, planes) })),
  });
});

/**
 * PATCH /api/members/:id — edición parcial. Dar de baja = { "estado": "inactivo" }.
 * Si cambia el plan, la cuota pasa a ser el precio del plan nuevo: la promo en curso se corta
 * y, si el plan nuevo es una promo, arranca este mes. Ver api/_lib/promos.js.
 */
export const PATCH = handler(async (request) => {
  const _id = parseObjectId(lastPathSegment(request));
  const data = validateMember(await readJson(request), { partial: true });
  const { members, plans } = await getCollections();

  if (data.planId || data.fechaAlta) {
    const actual = await members.findOne({ _id }, { projection: { planId: 1, fechaAlta: 1, promos: 1 } });
    if (!actual) throw new HttpError(404, "Usuario no encontrado");
    let promos = actual.promos ?? [];
    if (data.fechaAlta) promos = promosAlCambiarAlta(actual, data.fechaAlta);
    // El formulario manda el plan siempre: solo cuenta como cambio si es otro plan.
    if (data.planId && !data.planId.equals(actual.planId)) {
      const plan = await planAsignable(plans, data.planId, actual.planId);
      data.cuotaMensual = plan.precio;
      promos = promosAlCambiarPlan({ ...actual, fechaAlta: data.fechaAlta ?? actual.fechaAlta, promos }, plan);
    } else {
      delete data.planId;
    }
    data.promos = promos;
  }

  const updated = await members.findOneAndUpdate({ _id }, { $set: { ...data, updatedAt: new Date() } }, { returnDocument: "after" });
  if (!updated) throw new HttpError(404, "Usuario no encontrado");
  return json(toMember(updated, await mapaPlanes(plans)));
});
