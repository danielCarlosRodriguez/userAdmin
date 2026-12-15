import { getCollections } from "../_lib/db.js";
import { handler, HttpError, json, parseObjectId, readJson, searchParams } from "../_lib/http.js";
import { validatePayment, validatePaymentEdit } from "../_lib/validate.js";
import { addMonths, currentPeriodo, isPeriodo, periodoOf } from "../_lib/periodo.js";
import { cuotaDelMes, planDelMes, toPayment } from "../_lib/cuotas.js";
import { mapaPlanes } from "../_lib/planes.js";
import { aplicarVencimientos } from "../_lib/promos.js";

const MAX_MESES_ADELANTADOS = 12;

/** El mes pagado no puede ser anterior al alta ni estar demasiado adelantado. */
function validarPeriodo(member, periodo) {
  if (periodo < periodoOf(member.fechaAlta)) {
    throw new HttpError(422, "El período es anterior a la fecha de alta del usuario", { periodo: "Es anterior a su fecha de alta" });
  }
  if (periodo > addMonths(currentPeriodo(), MAX_MESES_ADELANTADOS)) {
    throw new HttpError(422, `No se pueden registrar pagos con más de ${MAX_MESES_ADELANTADOS} meses de adelanto`, {
      periodo: `Máximo ${MAX_MESES_ADELANTADOS} meses de adelanto`,
    });
  }
}

/** Con qué plan se pagó ese mes (ej. "Promo 50%"): se guarda en el pago aunque después el usuario cambie de plan. */
function planDelPago(member, periodo, planes) {
  const planId = planDelMes(member, periodo);
  if (!planId) return null;
  const nombre = planes.get(String(planId))?.nombre ?? member.promos?.find((p) => p.planId.equals(planId))?.nombre;
  return { id: planId, nombre: nombre ?? null };
}

/** GET /api/payments?periodo=YYYY-MM  |  GET /api/payments?memberId=... */
export const GET = handler(async (request) => {
  const params = searchParams(request);
  const periodo = params.get("periodo");
  const memberId = params.get("memberId");

  const filter = {};
  if (periodo) {
    if (!isPeriodo(periodo)) throw new HttpError(400, "Período inválido (AAAA-MM)");
    filter.periodo = periodo;
  }
  if (memberId) filter.memberId = parseObjectId(memberId);
  if (!periodo && !memberId) throw new HttpError(400, "Indicá periodo o memberId");

  const { payments } = await getCollections();
  const pagos = await payments.find(filter).sort({ periodo: -1, fechaPago: -1 }).toArray();
  return json({ items: pagos.map(toPayment) });
});

/** POST /api/payments — registra el pago de un mes */
export const POST = handler(async (request, { staff }) => {
  const data = validatePayment(await readJson(request));
  const { members, payments, plans } = await getCollections();
  await aplicarVencimientos({ members, plans });

  const member = await members.findOne({ _id: data.memberId });
  if (!member) throw new HttpError(404, "Usuario no encontrado");
  if (member.estado !== "activo") throw new HttpError(422, "El usuario está dado de baja");
  validarPeriodo(member, data.periodo);

  const planes = await mapaPlanes(plans);
  const doc = {
    ...data,
    monto: data.monto ?? cuotaDelMes(member, data.periodo, planes), // la cuota de ese mes (promo o no)
    plan: planDelPago(member, data.periodo, planes),
    registradoPor: { id: staff._id, nombre: staff.nombre, email: staff.email },
    createdAt: new Date(),
  };
  // El índice único (memberId, periodo) frena duplicados aun con requests simultáneos → 409.
  const { insertedId } = await payments.insertOne(doc);
  return json(toPayment({ _id: insertedId, ...doc }), 201);
});

/**
 * PATCH /api/payments?id=... — corrige un pago ya registrado (mes, monto, fecha, medio y nota).
 * Si cambia el mes, se recalcula con qué plan se pagó; si ese mes ya tiene pago, el índice único da 409.
 */
export const PATCH = handler(async (request, { staff }) => {
  const _id = parseObjectId(searchParams(request).get("id"));
  const data = validatePaymentEdit(await readJson(request));
  const { members, payments, plans } = await getCollections();

  const pago = await payments.findOne({ _id });
  if (!pago) throw new HttpError(404, "Pago no encontrado");

  const cambios = { ...data, editadoPor: { id: staff._id, nombre: staff.nombre, email: staff.email }, updatedAt: new Date() };
  if (data.periodo !== pago.periodo) {
    await aplicarVencimientos({ members, plans });
    const member = await members.findOne({ _id: pago.memberId });
    if (!member) throw new HttpError(404, "Usuario no encontrado");
    validarPeriodo(member, data.periodo);
    cambios.plan = planDelPago(member, data.periodo, await mapaPlanes(plans));
  }

  const actualizado = await payments.findOneAndUpdate({ _id }, { $set: cambios }, { returnDocument: "after" });
  if (!actualizado) throw new HttpError(404, "Pago no encontrado");
  return json(toPayment(actualizado));
});

/** DELETE /api/payments?id=... — deshace un pago registrado por error */
export const DELETE = handler(async (request) => {
  const _id = parseObjectId(searchParams(request).get("id"));
  const { payments } = await getCollections();
  const { deletedCount } = await payments.deleteOne({ _id });
  if (!deletedCount) throw new HttpError(404, "Pago no encontrado");
  return json({ ok: true });
});
