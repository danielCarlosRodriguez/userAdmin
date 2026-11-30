// Períodos como string "YYYY-MM" y fechas como "YYYY-MM-DD", siempre en la zona
// horaria del negocio, para no depender del UTC del servidor.
const TZ = process.env.APP_TIMEZONE || "America/Montevideo";

export const PERIODO_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const FECHA_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

// Día del mes a partir del cual un mes impago pasa de "pendiente" a "moroso".
export const DIA_LIMITE_PAGO = Number(process.env.DIA_LIMITE_PAGO) || 10;

export function today(now = new Date()) {
  // en-CA formatea como YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function currentPeriodo(now = new Date()) {
  return today(now).slice(0, 7);
}

export function isPeriodo(value) {
  return typeof value === "string" && PERIODO_RE.test(value);
}

export function isFecha(value) {
  if (typeof value !== "string" || !FECHA_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d; // descarta 31/02, etc.
}

export function periodoOf(fecha) {
  return fecha.slice(0, 7);
}

export function addDays(fecha, n) {
  const [y, m, d] = fecha.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function addMonths(periodo, n) {
  const [y, m] = periodo.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

// Lista inclusiva de períodos desde `desde` hasta `hasta`.
export function periodosEntre(desde, hasta) {
  const out = [];
  for (let p = desde; p <= hasta; p = addMonths(p, 1)) out.push(p);
  return out;
}
