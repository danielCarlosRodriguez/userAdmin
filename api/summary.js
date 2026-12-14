import { ORDEN_ES, getCollections } from "./_lib/db.js";
import { handler, HttpError, json, searchParams } from "./_lib/http.js";
import { addMonths, currentPeriodo, isPeriodo } from "./_lib/periodo.js";
import { estadoCuota, pagosPorMiembro } from "./_lib/cuotas.js";
import { mapaPlanes } from "./_lib/planes.js";
import { aplicarVencimientos, vistaPromos } from "./_lib/promos.js";

/**
 * GET /api/summary?periodo=YYYY-MM
 * KPIs del mes + estado de cuota de cada usuario activo que ya estaba inscrito en ese mes.
 * Alimenta tanto el Resumen como la vista "Cuotas del mes".
 */
export const GET = handler(async (request) => {
  const periodo = searchParams(request).get("periodo") || currentPeriodo();
  if (!isPeriodo(periodo)) throw new HttpError(400, "Período inválido (AAAA-MM)");

  const { members, payments, plans } = await getCollections();
  await aplicarVencimientos({ members, plans });
  const planes = await mapaPlanes(plans);
  const finDelMes = `${addMonths(periodo, 1)}-01`; // fechaAlta < primer día del mes siguiente
  const [activos, recaudacion] = await Promise.all([
    members
      .find({ estado: "activo", fechaAlta: { $lt: finDelMes } })
      .project({ nombre: 1, apellido: 1, documento: 1, telefono: 1, planId: 1, cuotaMensual: 1, promos: 1, fechaAlta: 1, estado: 1 })
      .sort({ nombre: 1, apellido: 1 })
      .collation(ORDEN_ES)
      .toArray(),
    payments
      .aggregate([{ $match: { periodo } }, { $group: { _id: null, total: { $sum: "$monto" }, cantidad: { $sum: 1 } } }])
      .toArray(),
  ]);

  const pagos = await pagosPorMiembro(payments, activos.map((m) => m._id), periodo);
  const items = activos.map(({ _id, ...m }) => ({
    id: _id.toString(),
    ...m,
    promos: vistaPromos(m.promos, planes),
    ...estadoCuota(m, pagos.get(_id.toString()), periodo, { planes }),
  }));

  const count = (estado) => items.filter((i) => i.estado === estado).length;
  return json({
    periodo,
    kpis: {
      activos: items.length,
      pagaronEsteMes: items.filter((i) => i.pagoDelMes).length,
      alDia: count("al_dia"),
      pendientes: count("pendiente"),
      morosos: count("moroso"),
      recaudado: recaudacion[0]?.total ?? 0, // incluye pagos de usuarios dados de baja luego
      pagosRegistrados: recaudacion[0]?.cantidad ?? 0,
    },
    items,
  });
});
