// Cuota de cada mes, con promos. Misma lógica que la API: api/_lib/cuotas.js → cuotaDelMes.
// u.promos: [{ nombre, precio, desde, hasta, aplicada, planSiguiente: { id, nombre, precio } }]

/** La promo que el usuario está usando ahora (todavía no pasó al plan siguiente), o null. */
export const promoEnCurso = (u) => u?.promos?.find((p) => !p.aplicada) ?? null;

/** Cuota del mes `periodo` ("YYYY-MM"): precio de la promo si cae dentro de una, si no la del plan. */
export function cuotaDelMes(u, periodo) {
  const promos = u?.promos ?? [];
  const promo = promos.find((p) => p.desde <= periodo && periodo <= p.hasta);
  if (promo) return promo.precio;
  const enCurso = promoEnCurso(u);
  if (enCurso && periodo > enCurso.hasta && enCurso.planSiguiente?.precio != null) return enCurso.planSiguiente.precio;
  return u?.cuotaMensual ?? null;
}
