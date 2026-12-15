import { HttpError, parseObjectId } from "./http.js";
import { isFecha, isPeriodo, today } from "./periodo.js";
import { ROLES } from "./staff.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TELEFONO_RE = /^[\d\s+()-]{6,30}$/;
const DOCUMENTO_RE = /^[A-Za-z0-9]{5,20}$/;
export const MEDIOS_PAGO = ["efectivo", "transferencia", "otro"];
export const ESTADOS_MIEMBRO = ["activo", "inactivo"];

const isEmpty = (v) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");

function text(value, { max, required, label }, errors, key) {
  if (isEmpty(value)) {
    if (required) errors[key] = `${label} es obligatorio`;
    return null;
  }
  if (typeof value !== "string") {
    errors[key] = `${label} debe ser texto`;
    return null;
  }
  const v = value.trim();
  if (v.length > max) errors[key] = `${label} admite hasta ${max} caracteres`;
  return v;
}

function money(value, { required, min, label }, errors, key) {
  if (isEmpty(value)) {
    if (required) errors[key] = `${label} es obligatorio`;
    return null;
  }
  const n = typeof value === "string" ? Number(value.replace(",", ".")) : value;
  if (typeof n !== "number" || !Number.isFinite(n) || n < min || n > 10_000_000) {
    errors[key] = `${label} debe ser un número válido${min > 0 ? " mayor a 0" : ""}`;
    return null;
  }
  return Math.round(n * 100) / 100;
}

function fecha(value, { required, label, noFutura }, errors, key) {
  if (isEmpty(value)) {
    if (required) errors[key] = `${label} es obligatoria`;
    return null;
  }
  if (!isFecha(value)) {
    errors[key] = `${label} no es una fecha válida (AAAA-MM-DD)`;
    return null;
  }
  if (noFutura && value > today()) errors[key] = `${label} no puede ser futura`;
  return value;
}

/**
 * Valida y limpia los datos de un usuario.
 * partial=true (PATCH): solo valida los campos presentes y permite vaciar opcionales.
 */
export function validateMember(body, { partial = false } = {}) {
  const errors = {};
  const out = {};
  const has = (k) => Object.hasOwn(body, k);
  const need = (k) => !partial || has(k);

  if (need("nombre")) out.nombre = text(body.nombre, { max: 80, required: true, label: "Nombre" }, errors, "nombre");
  if (need("apellido")) out.apellido = text(body.apellido, { max: 80, required: true, label: "Apellido" }, errors, "apellido");

  if (need("documento")) {
    const raw = text(body.documento, { max: 30, required: true, label: "Documento" }, errors, "documento");
    if (raw !== null) {
      const doc = raw.replace(/[.\-\s]/g, "").toUpperCase();
      if (!DOCUMENTO_RE.test(doc)) errors.documento = "Documento inválido (5 a 20 letras o números)";
      out.documento = doc;
    }
  }

  if (has("email")) {
    const email = text(body.email, { max: 120, label: "Email" }, errors, "email");
    if (email !== null && !EMAIL_RE.test(email)) errors.email = "Email inválido";
    out.email = email?.toLowerCase() ?? null;
  }

  if (has("telefono")) {
    const tel = text(body.telefono, { max: 30, label: "Teléfono" }, errors, "telefono");
    if (tel !== null && !TELEFONO_RE.test(tel)) errors.telefono = "Teléfono inválido";
    out.telefono = tel;
  }

  if (has("fechaNacimiento")) {
    out.fechaNacimiento = fecha(body.fechaNacimiento, { label: "Fecha de nacimiento", noFutura: true }, errors, "fechaNacimiento");
  }

  if (need("fechaAlta")) {
    const value = isEmpty(body.fechaAlta) && !partial ? today() : body.fechaAlta;
    out.fechaAlta = fecha(value, { required: true, label: "Fecha de alta" }, errors, "fechaAlta");
  }

  // La cuota la fija el plan: acá solo se valida el id; el endpoint busca el plan y copia su precio.
  if (need("planId")) {
    if (isEmpty(body.planId)) errors.planId = "Elegí un plan";
    else {
      try {
        out.planId = parseObjectId(body.planId);
      } catch {
        errors.planId = "Plan inválido";
      }
    }
  }

  if (has("notas")) out.notas = text(body.notas, { max: 500, label: "Notas" }, errors, "notas");

  if (partial && has("estado")) {
    if (!ESTADOS_MIEMBRO.includes(body.estado)) errors.estado = "Estado inválido";
    else out.estado = body.estado;
  }

  if (Object.keys(errors).length) throw new HttpError(422, "Datos inválidos", errors);
  if (partial && !Object.keys(out).length) throw new HttpError(400, "No hay campos para actualizar");
  return out;
}

export const COLORES_PLAN = ["indigo", "violeta", "azul", "turquesa", "dorado", "gris"];

// Duración del plan en meses: de 1 a 11 meses, 1 año o 2 años. Sin duración (null) = no vence.
// Un plan con duración es una promo: al terminar, el usuario pasa a `planSiguienteId`.
export const DURACIONES_PLAN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 24];

/** Valida un plan. partial=true (PATCH): solo los campos presentes. */
export function validatePlan(body, { partial = false } = {}) {
  const errors = {};
  const out = {};
  const has = (k) => Object.hasOwn(body, k);
  const need = (k) => !partial || has(k);

  if (need("nombre")) out.nombre = text(body.nombre, { max: 40, required: true, label: "Nombre" }, errors, "nombre");
  if (need("precio")) out.precio = money(body.precio, { required: true, min: 0.01, label: "Precio" }, errors, "precio");
  if (has("descripcion")) out.descripcion = text(body.descripcion, { max: 200, label: "Descripción" }, errors, "descripcion");
  // Duración y plan siguiente van juntos: o el plan no vence, o vence y dice a qué plan pasa.
  if (need("duracionMeses") || has("planSiguienteId")) {
    if (isEmpty(body.duracionMeses)) {
      out.duracionMeses = null;
      out.planSiguienteId = null;
    } else {
      const meses = Number(body.duracionMeses);
      if (!DURACIONES_PLAN.includes(meses)) errors.duracionMeses = "Elegí una duración válida";
      else out.duracionMeses = meses;
      if (isEmpty(body.planSiguienteId)) errors.planSiguienteId = "Elegí a qué plan pasa al terminar";
      else {
        try {
          out.planSiguienteId = parseObjectId(body.planSiguienteId);
        } catch {
          errors.planSiguienteId = "Plan inválido";
        }
      }
    }
  }
  if (need("color")) {
    const color = isEmpty(body.color) ? "indigo" : body.color;
    if (!COLORES_PLAN.includes(color)) errors.color = "Color inválido";
    else out.color = color;
  }
  if (partial && has("activo")) {
    if (typeof body.activo !== "boolean") errors.activo = "Valor inválido";
    else out.activo = body.activo;
  }

  if (Object.keys(errors).length) throw new HttpError(422, "Datos inválidos", errors);
  if (partial && !Object.keys(out).length) throw new HttpError(400, "No hay campos para actualizar");
  if (out.nombre) out.nombreKey = out.nombre.toLocaleLowerCase("es"); // para que "VIP" y "vip" no se repitan
  return out;
}

/**
 * Valida un integrante del equipo (staff). El email no se cambia después de creado:
 * para otra cuenta de Google se agrega otra persona.
 */
export function validateStaff(body, { partial = false } = {}) {
  const errors = {};
  const out = {};
  const has = (k) => Object.hasOwn(body, k);

  if (!partial) {
    const email = text(body.email, { max: 120, required: true, label: "Email" }, errors, "email");
    if (email !== null && !EMAIL_RE.test(email)) errors.email = "Email inválido";
    out.email = email?.toLowerCase() ?? null;
  }
  if (has("nombre")) out.nombre = text(body.nombre, { max: 80, label: "Nombre" }, errors, "nombre");
  if (!partial || has("rol")) {
    if (!ROLES.includes(body.rol)) errors.rol = "Elegí un rol";
    else out.rol = body.rol;
  }
  if (partial && has("activo")) {
    if (typeof body.activo !== "boolean") errors.activo = "Valor inválido";
    else out.activo = body.activo;
  }

  if (Object.keys(errors).length) throw new HttpError(422, "Datos inválidos", errors);
  if (partial && !Object.keys(out).length) throw new HttpError(400, "No hay campos para actualizar");
  return out;
}

/**
 * Valida una solicitud del formulario público (/inscripcion): mismos datos y reglas que el alta
 * de un usuario, pero el teléfono es obligatorio (para poder contactarlo) y no trae fecha de alta
 * (se define al aprobarla). `comentario` es opcional.
 */
export function validateSolicitud(body) {
  const errors = {};
  let datos = {};
  try {
    const { fechaAlta: _f, notas: _n, ...rest } = validateMember({
      nombre: body.nombre,
      apellido: body.apellido,
      documento: body.documento,
      email: body.email,
      telefono: body.telefono,
      fechaNacimiento: body.fechaNacimiento,
      planId: body.planId,
    });
    datos = rest;
  } catch (err) {
    if (!(err instanceof HttpError) || !err.details) throw err;
    Object.assign(errors, err.details); // se juntan con los de abajo: el cliente ve todos de una vez
  }
  if (isEmpty(body.telefono)) errors.telefono ??= "Dejanos un teléfono para poder contactarte";
  const comentario = text(body.comentario, { max: 300, label: "Comentario" }, errors, "comentario");
  if (Object.keys(errors).length) throw new HttpError(422, "Datos inválidos", errors);
  return { ...datos, comentario };
}

/** Edición de un pago ya registrado: mes, monto, fecha, medio y nota (el usuario no cambia). */
export function validatePaymentEdit(body) {
  const errors = {};
  const out = {};

  if (!isPeriodo(body.periodo)) errors.periodo = "Período inválido (AAAA-MM)";
  else out.periodo = body.periodo;

  out.monto = money(body.monto, { required: true, min: 0.01, label: "Monto" }, errors, "monto");
  out.fechaPago = fecha(body.fechaPago, { required: true, label: "Fecha de pago", noFutura: true }, errors, "fechaPago");

  if (!MEDIOS_PAGO.includes(body.medio)) errors.medio = "Medio de pago inválido";
  else out.medio = body.medio;

  out.nota = text(body.nota, { max: 300, label: "Nota" }, errors, "nota");

  if (Object.keys(errors).length) throw new HttpError(422, "Datos inválidos", errors);
  return out;
}

export function validatePayment(body) {
  const errors = {};
  const out = {};

  try {
    out.memberId = parseObjectId(body.memberId);
  } catch {
    errors.memberId = "Usuario inválido";
  }

  if (!isPeriodo(body.periodo)) errors.periodo = "Período inválido (AAAA-MM)";
  else out.periodo = body.periodo;

  out.monto = money(body.monto, { min: 0.01, label: "Monto" }, errors, "monto"); // null => se usa la cuota del usuario
  out.fechaPago = fecha(isEmpty(body.fechaPago) ? today() : body.fechaPago, { required: true, label: "Fecha de pago", noFutura: true }, errors, "fechaPago");

  const medio = isEmpty(body.medio) ? "efectivo" : body.medio;
  if (!MEDIOS_PAGO.includes(medio)) errors.medio = "Medio de pago inválido";
  else out.medio = medio;

  out.nota = text(body.nota, { max: 300, label: "Nota" }, errors, "nota");

  if (Object.keys(errors).length) throw new HttpError(422, "Datos inválidos", errors);
  return out;
}
