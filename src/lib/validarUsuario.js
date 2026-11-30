import { hoy, parseMonto } from "./format.js";

// Mismas reglas que el servidor (api/_lib/validate.js), para avisar antes de enviar.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TELEFONO_RE = /^[\d\s+()-]{6,30}$/;
const DOCUMENTO_RE = /^[A-Za-z0-9]{5,20}$/;

export const USUARIO_VACIO = {
  nombre: "",
  apellido: "",
  documento: "",
  fechaNacimiento: "",
  email: "",
  telefono: "",
  fechaAlta: "",
  cuotaMensual: "",
  notas: "",
};

/** Devuelve { errores, datos }: errores por campo y el objeto limpio para enviar a la API. */
export function validarUsuario(v) {
  const errores = {};
  const t = (k) => (v[k] ?? "").toString().trim();

  if (!t("nombre")) errores.nombre = "Ingresá el nombre";
  else if (t("nombre").length > 80) errores.nombre = "Máximo 80 caracteres";
  if (!t("apellido")) errores.apellido = "Ingresá el apellido";
  else if (t("apellido").length > 80) errores.apellido = "Máximo 80 caracteres";

  const doc = t("documento").replace(/[.\-\s]/g, "");
  if (!doc) errores.documento = "Ingresá el documento";
  else if (!DOCUMENTO_RE.test(doc)) errores.documento = "Entre 5 y 20 letras o números (los puntos y guiones se ignoran)";

  if (t("email") && !EMAIL_RE.test(t("email"))) errores.email = "Revisá el email (ej.: nombre@correo.com)";
  if (t("telefono") && !TELEFONO_RE.test(t("telefono"))) errores.telefono = "Solo números, espacios, +, guiones o paréntesis";
  if (t("fechaNacimiento") && t("fechaNacimiento") > hoy()) errores.fechaNacimiento = "No puede ser una fecha futura";
  if (!t("fechaAlta")) errores.fechaAlta = "Indicá la fecha de alta";

  const cuota = parseMonto(t("cuotaMensual"));
  if (t("cuotaMensual") === "") errores.cuotaMensual = "Ingresá la cuota mensual";
  else if (cuota === null || cuota < 0) errores.cuotaMensual = "Ingresá un monto válido (ej.: 1500)";

  if (t("notas").length > 500) errores.notas = "Máximo 500 caracteres";

  return {
    errores,
    datos: {
      nombre: t("nombre"),
      apellido: t("apellido"),
      documento: t("documento"),
      fechaNacimiento: t("fechaNacimiento"),
      email: t("email"),
      telefono: t("telefono"),
      fechaAlta: t("fechaAlta"),
      cuotaMensual: cuota,
      notas: t("notas"),
    },
  };
}

/** De un usuario de la API a los valores del formulario. */
export function usuarioAFormulario(u) {
  return {
    nombre: u.nombre ?? "",
    apellido: u.apellido ?? "",
    documento: u.documento ?? "",
    fechaNacimiento: u.fechaNacimiento ?? "",
    email: u.email ?? "",
    telefono: u.telefono ?? "",
    fechaAlta: u.fechaAlta ?? "",
    cuotaMensual: u.cuotaMensual != null ? String(u.cuotaMensual) : "",
    notas: u.notas ?? "",
  };
}
