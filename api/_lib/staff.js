import { emailKey, ownerEmail } from "./auth.js";

/** Roles del equipo. admin: todo. operador: usuarios y cuotas (sin planes ni equipo). */
export const ROLES = ["admin", "operador"];

/** Formato de la API. `dueno`: es ADMIN_EMAIL (no se puede desactivar ni cambiar de rol). */
export function toStaff(doc) {
  const { _id, emailKey: key, sv: _sv, googleId: _g, ...rest } = doc;
  const owner = ownerEmail();
  return { id: _id.toString(), ...rest, dueno: Boolean(owner) && key === emailKey(owner) };
}
