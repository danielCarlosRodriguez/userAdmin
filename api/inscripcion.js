import { getCollections } from "./_lib/db.js";
import { clientIp, handler, HttpError, json, readJson } from "./_lib/http.js";
import { validateSolicitud } from "./_lib/validate.js";
import { esPromo } from "./_lib/planes.js";

/*
  Formulario público de inscripción (/inscripcion): sin login.
  El cliente deja sus datos y elige un plan; queda una solicitud "pendiente" que el equipo
  aprueba (se crea el usuario) o descarta desde Solicitudes. Nunca crea usuarios directamente.
*/

const MAX_POR_HORA = 5; // envíos por IP por hora, para frenar abusos

/** GET /api/inscripcion — planes que se pueden elegir (activos), con el precio y, si es promo, a qué pasa. */
export const GET = handler(
  async () => {
    const { plans } = await getCollections();
    const docs = await plans.find({ activo: { $ne: false } }).sort({ precio: 1, nombre: 1 }).toArray();
    const porId = new Map(docs.map((p) => [p._id.toString(), p]));
    const items = docs.map((p) => {
      const siguiente = esPromo(p) ? porId.get(p.planSiguienteId.toString()) : null;
      return {
        id: p._id.toString(),
        nombre: p.nombre,
        precio: p.precio,
        descripcion: p.descripcion ?? null,
        color: p.color,
        duracionMeses: esPromo(p) ? p.duracionMeses : null,
        siguiente: siguiente ? { nombre: siguiente.nombre, precio: siguiente.precio } : null,
      };
    });
    return json({ items });
  },
  { public: true },
);

/** POST /api/inscripcion — deja una solicitud pendiente. Responde siempre lo mismo (no revela si ya existe). */
export const POST = handler(
  async (request) => {
    const body = await readJson(request);
    // Trampa para robots: un campo oculto que una persona nunca completa.
    if (typeof body.sitio === "string" && body.sitio.trim()) return json({ ok: true }, 201);

    const data = validateSolicitud(body);
    const { plans, solicitudes } = await getCollections();
    const plan = await plans.findOne({ _id: data.planId, activo: { $ne: false } });
    if (!plan) throw new HttpError(422, "Datos inválidos", { planId: "Ese plan ya no está disponible. Elegí otro." });

    const ip = clientIp(request);
    const haceUnaHora = new Date(Date.now() - 3600_000);
    if ((await solicitudes.countDocuments({ ip, createdAt: { $gte: haceUnaHora } })) >= MAX_POR_HORA) {
      throw new HttpError(429, "Recibimos varias solicitudes desde esta conexión. Probá de nuevo en un rato.");
    }

    // Si la misma persona (documento) ya tiene una solicitud pendiente, se actualiza en lugar de duplicarla.
    const now = new Date();
    await solicitudes.updateOne(
      { documento: data.documento, estado: "pendiente" },
      { $set: { ...data, ip, updatedAt: now }, $setOnInsert: { estado: "pendiente", createdAt: now } },
      { upsert: true },
    );
    return json({ ok: true }, 201);
  },
  { public: true },
);
