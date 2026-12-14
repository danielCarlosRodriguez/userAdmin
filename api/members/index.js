import { ORDEN_ES, getCollections } from "../_lib/db.js";
import { handler, HttpError, json, parseObjectId, readJson, searchParams } from "../_lib/http.js";
import { validateMember } from "../_lib/validate.js";
import { currentPeriodo, isPeriodo, periodoOf } from "../_lib/periodo.js";
import { estadoCuota, pagosPorMiembro, toMember } from "../_lib/cuotas.js";
import { mapaPlanes, planAsignable } from "../_lib/planes.js";
import { aplicarVencimientos, nuevaPromo } from "../_lib/promos.js";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const FILTROS_CUOTA = ["al_dia", "pendiente", "moroso"];

/**
 * GET /api/members?q=&estado=activo|inactivo&cuota=al_dia|pendiente|moroso&plan=<id>&periodo=YYYY-MM&page=1&limit=20
 */
export const GET = handler(async (request) => {
  const params = searchParams(request);
  const q = (params.get("q") || "").trim().slice(0, 80);
  const estado = params.get("estado");
  const cuota = params.get("cuota");
  const periodo = params.get("periodo") || currentPeriodo();
  const page = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(params.get("limit"), 10) || 20));

  if (!isPeriodo(periodo)) throw new HttpError(400, "Período inválido (AAAA-MM)");
  if (estado && !["activo", "inactivo"].includes(estado)) throw new HttpError(400, "Estado inválido");
  if (cuota && !FILTROS_CUOTA.includes(cuota)) throw new HttpError(400, "Filtro de cuota inválido");

  const filter = {};
  if (estado) filter.estado = estado;
  if (params.get("plan")) filter.planId = parseObjectId(params.get("plan"));
  if (q) {
    const re = new RegExp(escapeRegex(q), "i");
    const doc = q.replace(/[.\-\s]/g, "");
    filter.$or = [{ nombre: re }, { apellido: re }, { email: re }, ...(doc ? [{ documento: new RegExp(escapeRegex(doc), "i") }] : [])];
  }

  const { members, payments, plans } = await getCollections();
  await aplicarVencimientos({ members, plans });
  const planes = await mapaPlanes(plans);
  const sort = { nombre: 1, apellido: 1 }; // con ORDEN_ES: alfabético en español

  let docs;
  let total;
  if (cuota) {
    // El estado de cuota se calcula en memoria: se trae todo lo que matchea y se pagina después.
    // Suficiente para la escala de un equipo interno (miles de usuarios).
    const all = await members.find(filter).sort(sort).collation(ORDEN_ES).toArray();
    const pagos = await pagosPorMiembro(payments, all.map((m) => m._id), periodo);
    const filtered = all
      .map((m) => ({ m, cuota: estadoCuota(m, pagos.get(m._id.toString()), periodo, { planes }) }))
      .filter((x) => x.cuota.estado === cuota);
    total = filtered.length;
    docs = filtered.slice((page - 1) * limit, page * limit);
  } else {
    [total, docs] = await Promise.all([
      members.countDocuments(filter),
      members.find(filter).sort(sort).collation(ORDEN_ES).skip((page - 1) * limit).limit(limit).toArray(),
    ]);
    const pagos = await pagosPorMiembro(payments, docs.map((m) => m._id), periodo);
    docs = docs.map((m) => ({ m, cuota: estadoCuota(m, pagos.get(m._id.toString()), periodo, { planes }) }));
  }

  return json({
    items: docs.map(({ m, cuota }) => ({ ...toMember(m, planes), cuota })),
    total,
    page,
    limit,
    periodo,
  });
});

/** POST /api/members — inscripción */
export const POST = handler(async (request) => {
  const data = validateMember(await readJson(request));
  const { members, plans } = await getCollections();
  const plan = await planAsignable(plans, data.planId);
  data.cuotaMensual = plan.precio; // la cuota la fija el plan
  // Si el plan es una promo, arranca el mes de alta (ej. 6 meses a $600 y después pasa a Normal).
  const promo = nuevaPromo(plan, periodoOf(data.fechaAlta));
  const now = new Date();
  const doc = {
    email: null,
    telefono: null,
    fechaNacimiento: null,
    notas: null,
    ...data,
    promos: promo ? [promo] : [],
    estado: "activo",
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await members.insertOne(doc);
  return json(toMember({ _id: insertedId, ...doc }, await mapaPlanes(plans)), 201);
});
