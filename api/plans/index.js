import { getCollections } from "../_lib/db.js";
import { handler, HttpError, json, readJson } from "../_lib/http.js";
import { validatePlan } from "../_lib/validate.js";
import { toPlan, validarPromo } from "../_lib/planes.js";

const nombreRepetido = () => new HttpError(409, "Ya existe un plan con ese nombre", { nombre: "Ya existe un plan con ese nombre" });

/** GET /api/plans — todos los planes (activos primero) con la cantidad de usuarios activos de cada uno */
export const GET = handler(async () => {
  const { plans, members } = await getCollections();
  const [docs, conteo] = await Promise.all([
    plans.find().sort({ activo: -1, precio: 1, nombre: 1 }).toArray(),
    members.aggregate([{ $match: { estado: "activo" } }, { $group: { _id: "$planId", n: { $sum: 1 } } }]).toArray(),
  ]);
  const usuarios = new Map(conteo.map((c) => [String(c._id), c.n]));
  return json({ items: docs.map((p) => toPlan(p, usuarios.get(p._id.toString()) ?? 0)) });
});

/** POST /api/plans — solo administradores */
export const POST = handler(
  async (request) => {
    const data = validatePlan(await readJson(request));
    const { plans } = await getCollections();
    await validarPromo(plans, data);
    const now = new Date();
    const doc = { descripcion: null, duracionMeses: null, planSiguienteId: null, ...data, activo: true, createdAt: now, updatedAt: now };
    try {
      const { insertedId } = await plans.insertOne(doc);
      return json(toPlan({ _id: insertedId, ...doc }, 0), 201);
    } catch (err) {
      if (err?.code === 11000) throw nombreRepetido();
      throw err;
    }
  },
  { roles: ["admin"] },
);
