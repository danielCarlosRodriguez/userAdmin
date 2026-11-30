const TZ = "America/Montevideo";
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

const montoFmt = new Intl.NumberFormat("es-UY", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** 1500 → "$ 1.500" */
export function formatMonto(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
  return `$ ${montoFmt.format(Number(n))}`;
}

/** "2026-11-30" → "30/11/2026" (sin pasar por Date, para no correr el día por zona horaria) */
export function formatFecha(iso) {
  if (!iso || typeof iso !== "string") return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return d && m && y ? `${d}/${m}/${y}` : "—";
}

/** "2026-11" → "Noviembre 2026" */
export function formatPeriodo(periodo) {
  if (!periodo) return "—";
  const [y, m] = periodo.split("-").map(Number);
  return `${MESES[m - 1]} ${y}`;
}

/** Hoy en la zona horaria del negocio, "YYYY-MM-DD" */
export function hoy(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function periodoActual(now = new Date()) {
  return hoy(now).slice(0, 7);
}

/** Iniciales para el avatar: "Lucía Fernández" → "LF" */
export function iniciales(nombre = "", apellido = "") {
  return `${nombre.trim()[0] ?? ""}${apellido.trim()[0] ?? ""}`.toUpperCase();
}
