import { getCollections } from "../_lib/db.js";
import { handler, HttpError, json, lastPathSegment, parseObjectId, readJson } from "../_lib/http.js";
import { validatePlan } from "../_lib/validate.js";
import { esPromo, toPlan, validarPromo } from "../_lib/planes.js";

/**
 * PATCH /api/plans/:id — editar, archivar ({ activo: false }) o reactivar.
 * Si cambia el precio, se actualiza la cuota de todos los usuarios del plan
 * (los pagos ya registrados conservan su monto). Solo administradores.
 */
export const PATCH = handler(
  async (request) => {
    const _id = parseObjectId(lastPathSegment(request));
    const data = validatePlan(await readJson(request), { partial: true });
    const { plans, members } = await getCollections();
    await validarPromo(plans, data, _id);

    let updated;
    try {
      updated = await plans.findOneAndUpdate({ _id }, { $set: { ...data, updatedAt: new Date() } }, { returnDocument: "after" });
    } catch (err) {
      if (err?.code === 11000) throw new HttpError(409, "Ya existe un plan con ese nombre", { nombre: "Ya existe un plan con ese nombre" });
      throw err;
    }
    if (!updated) throw new HttpError(404, "Plan no encontrado");

    let usuariosActualizados = 0;
    if (data.precio !== undefined) {
      const r = await members.updateMany(
        { planId: _id, cuotaMensual: { $ne: data.precio } },
        { $set: { cuotaMensual: data.precio, updatedAt: new Date() } },
      );
      usuariosActualizados = r.modifiedCount;
      // Quienes están en la promo de este plan también pasan a pagar el precio nuevo (lo que queda de la promo).
      await members.updateMany(
        { promos: { $elemMatch: { planId: _id, aplicada: false } } },
        { $set: { "promos.$[p].precio": data.precio } },
        { arrayFilters: [{ "p.planId": _id, "p.aplicada": false }] },
      );
    }
    const usuarios = await members.countDocuments({ planId: _id, estado: "activo" });
    return json({ ...toPlan(updated, usuarios), usuariosActualizados });
  },
  { roles: ["admin"] },
);

/** DELETE /api/plans/:id — solo si ningún usuario (activo o dado de baja) lo tiene; si no, conviene archivarlo. Solo administradores. */
export const DELETE = handler(
  async (request) => {
    const _id = parseObjectId(lastPathSegment(request));
    const { plans, members } = await getCollections();
    const enUso = await members.countDocuments({ planId: _id });
    if (enUso) {
      throw new HttpError(409, `No se puede eliminar: ${enUso} ${enUso === 1 ? "usuario tiene" : "usuarios tienen"} este plan. Cambiales el plan o archivalo.`);
    }
    const promos = (await plans.find({ planSiguienteId: _id }, { projection: { nombre: 1, duracionMeses: 1, planSiguienteId: 1 } }).toArray()).filter(esPromo);
    if (promos.length) {
      throw new HttpError(409, `No se puede eliminar: ${promos.map((p) => `"${p.nombre}"`).join(", ")} pasa a este plan al terminar. Cambiá eso primero o archivalo.`);
    }
    const esperando = await members.countDocuments({ promos: { $elemMatch: { planSiguienteId: _id, aplicada: false } } });
    if (esperando) {
      throw new HttpError(409, `No se puede eliminar: ${esperando} ${esperando === 1 ? "usuario pasa" : "usuarios pasan"} a este plan cuando termine su promo. Archivalo.`);
    }
    const { deletedCount } = await plans.deleteOne({ _id });
    if (!deletedCount) throw new HttpError(404, "Plan no encontrado");
    return json({ ok: true });
  },
  { roles: ["admin"] },
);
