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

/** Cédula uruguaya de 8 dígitos → "4.512.334-1"; cualquier otro documento se muestra tal cual. */
export function formatDocumento(doc) {
  if (!doc) return "—";
  return /^\d{8}$/.test(doc) ? doc.replace(/^(\d)(\d{3})(\d{3})(\d)$/, "$1.$2.$3-$4") : doc;
}

/**
 * Convierte lo que escribe la persona en un número: "1.500" → 1500, "1500,50" → 1500.5, "$ 2.000" → 2000.
 * Devuelve null si no es un número válido.
 */
export function parseMonto(texto) {
  if (typeof texto === "number") return Number.isFinite(texto) ? texto : null;
  let s = String(texto ?? "").replace(/[$\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); // 1.500,50 → 1500.50
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); // 1.500 → 1500
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Iniciales para el avatar: "Lucía Fernández" → "LF" */
export function iniciales(nombre = "", apellido = "") {
  return `${nombre.trim()[0] ?? ""}${apellido.trim()[0] ?? ""}`.toUpperCase();
}

const fechaHoraFmt = new Intl.DateTimeFormat("es-UY", {
  timeZone: TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Fecha y hora de un instante (ISO con hora, ej. "2026-12-14T13:05:00.000Z") → "14/12/2026, 10:05" */
export function formatFechaHora(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : fechaHoraFmt.format(d);
}
