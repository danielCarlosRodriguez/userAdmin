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

export const dotPlan = (color) => (COLORES_PLAN.find((c) => c.id === color) ?? COLORES_PLAN[0]).dot;
