import { getCollections } from "../_lib/db.js";
import { handler, HttpError, json, parseObjectId, readJson, searchParams } from "../_lib/http.js";
import { validatePayment } from "../_lib/validate.js";
import { addMonths, currentPeriodo, isPeriodo, periodoOf } from "../_lib/periodo.js";
import { toPayment } from "../_lib/cuotas.js";

const MAX_MESES_ADELANTADOS = 12;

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
  const { members, payments } = await getCollections();

  const member = await members.findOne({ _id: data.memberId });
  if (!member) throw new HttpError(404, "Usuario no encontrado");
  if (member.estado !== "activo") throw new HttpError(422, "El usuario está dado de baja");
  if (data.periodo < periodoOf(member.fechaAlta)) {
    throw new HttpError(422, "El período es anterior a la fecha de alta del usuario");
  }
  if (data.periodo > addMonths(currentPeriodo(), MAX_MESES_ADELANTADOS)) {
    throw new HttpError(422, `No se pueden registrar pagos con más de ${MAX_MESES_ADELANTADOS} meses de adelanto`);
  }

  const doc = {
    ...data,
    monto: data.monto ?? member.cuotaMensual,
    registradoPor: { id: staff._id, nombre: staff.nombre, email: staff.email },
    createdAt: new Date(),
  };
  // El índice único (memberId, periodo) frena duplicados aun con requests simultáneos → 409.
  const { insertedId } = await payments.insertOne(doc);
  return json(toPayment({ _id: insertedId, ...doc }), 201);
});
