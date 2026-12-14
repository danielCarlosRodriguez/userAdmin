// Colores de plan (los mismos que acepta la API: api/_lib/validate.js → COLORES_PLAN).
// Se muestran como un punto junto al nombre, para no confundirse con los colores de estado de pago.
export const COLORES_PLAN = [
  { id: "indigo", label: "Índigo", dot: "bg-[#5e6ad2]" },
  { id: "violeta", label: "Violeta", dot: "bg-[#9b5de5]" },
  { id: "azul", label: "Azul", dot: "bg-[#2f80ed]" },
  { id: "turquesa", label: "Turquesa", dot: "bg-[#13a3a3]" },
  { id: "dorado", label: "Dorado", dot: "bg-[#c9a227]" },
  { id: "gris", label: "Gris", dot: "bg-[#8a8f98]" },
];

// Duraciones (las mismas que acepta la API: api/_lib/validate.js → DURACIONES_PLAN).
// Un plan con duración es una promo: al terminar, el usuario pasa a otro plan (planSiguienteId).

/** null → "Sin vencimiento", 6 → "6 meses", 12 → "1 año", 24 → "2 años" */
export function formatDuracion(meses) {
  if (!meses) return "Sin vencimiento";
  if (meses % 12 === 0) return meses === 12 ? "1 año" : `${meses / 12} años`;
  return meses === 1 ? "1 mes" : `${meses} meses`;
}

export const DURACIONES_PLAN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 24].map((m) => ({ meses: m, label: formatDuracion(m) }));

export const esPromo = (plan) => Boolean(plan?.duracionMeses && plan?.planSiguienteId);

export const dotPlan = (color) => (COLORES_PLAN.find((c) => c.id === color) ?? COLORES_PLAN[0]).dot;
