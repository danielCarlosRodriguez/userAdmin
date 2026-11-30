// Asigna un plan a cada usuario que todavía no tiene (datos anteriores a los planes).
// Agrupa por la cuota que ya paga y crea (o reutiliza) un plan con ese precio:
// así a nadie le cambia lo que paga. Se puede correr varias veces sin efecto extra.
//
//   npm run migrar:planes            → muestra qué haría, sin cambiar nada
//   npm run migrar:planes -- --aplicar
import { existsSync } from "node:fs";

for (const f of [".env.local", ".env"]) if (existsSync(f)) process.loadEnvFile(f);
const { getCollections, getDb } = await import("../api/_lib/db.js");
const { NOMBRES_POR_PRECIO } = await import("./planes-sugeridos.js");

const aplicar = process.argv.includes("--aplicar");
const { members, plans } = await getCollections();
const dbName = (await getDb()).databaseName;

const sinPlan = await members.find({ $or: [{ planId: { $exists: false } }, { planId: null }] }).toArray();
if (!sinPlan.length) {
  console.log(`Base "${dbName}": todos los usuarios ya tienen plan. Nada que hacer.`);
  process.exit(0);
}

const porPrecio = new Map();
for (const m of sinPlan) {
  const k = m.cuotaMensual ?? 0;
  if (!porPrecio.has(k)) porPrecio.set(k, []);
  porPrecio.get(k).push(m);
}

console.log(`Base "${dbName}": ${sinPlan.length} usuarios sin plan.${aplicar ? "" : " (simulación: agregá --aplicar para guardar)"}`);
const now = new Date();
for (const [precio, grupo] of [...porPrecio].sort((a, b) => a[0] - b[0])) {
  let plan = await plans.findOne({ precio, activo: { $ne: false } });
  const sugerido = NOMBRES_POR_PRECIO[precio] ?? { nombre: `Plan $ ${precio}`, color: "gris", descripcion: null };
  if (!plan && aplicar) {
    let nombre = sugerido.nombre;
    if (await plans.findOne({ nombreKey: nombre.toLocaleLowerCase("es") })) nombre = `${nombre} $ ${precio}`;
    const doc = {
      nombre,
      nombreKey: nombre.toLocaleLowerCase("es"),
      precio,
      descripcion: sugerido.descripcion,
      color: sugerido.color,
      activo: true,
      demo: grupo.every((m) => m.demo), // si solo lo usan socios de ejemplo, se borra con ellos
      createdAt: now,
      updatedAt: now,
    };
    const { insertedId } = await plans.insertOne(doc);
    plan = { _id: insertedId, ...doc };
  }
  const nombrePlan = plan?.nombre ?? `${sugerido.nombre} (nuevo)`;
  console.log(`  $ ${precio}: ${grupo.length} usuarios → plan "${nombrePlan}"`);
  if (aplicar) {
    await members.updateMany({ _id: { $in: grupo.map((m) => m._id) } }, { $set: { planId: plan._id, cuotaMensual: plan.precio } });
  }
}
process.exit(0);
