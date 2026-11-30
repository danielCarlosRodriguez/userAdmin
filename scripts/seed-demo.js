// Carga ~30 socios de ejemplo (con historial de pagos) en la base de MONGODB_URI.
// Son ficticios pero realistas. Quedan marcados con `demo: true` para poder borrarlos.
//
//   npm run seed:demo           → carga los datos de ejemplo
//   npm run seed:demo:borrar    → borra SOLO los socios de ejemplo, sus pagos y los planes de ejemplo sin uso
import { existsSync } from "node:fs";

for (const f of [".env.local", ".env"]) if (existsSync(f)) process.loadEnvFile(f);
const { getCollections, getDb } = await import("../api/_lib/db.js");
const { today, addMonths, periodosEntre } = await import("../api/_lib/periodo.js");
const { NOMBRES_POR_PRECIO } = await import("./planes-sugeridos.js");

const { members, payments, plans } = await getCollections();
const dbName = (await getDb()).databaseName;

if (process.argv.includes("--borrar")) {
  const ids = (await members.find({ demo: true }, { projection: { _id: 1 } }).toArray()).map((m) => m._id);
  const p = await payments.deleteMany({ memberId: { $in: ids } });
  const m = await members.deleteMany({ demo: true });
  // Planes de ejemplo que ya nadie usa
  const enUso = await members.distinct("planId");
  const pl = await plans.deleteMany({ demo: true, _id: { $nin: enUso } });
  console.log(`Base "${dbName}": borrados ${m.deletedCount} socios de ejemplo, ${p.deletedCount} pagos y ${pl.deletedCount} planes de ejemplo.`);
  process.exit(0);
}

if (await members.countDocuments({ demo: true })) {
  console.log(`Base "${dbName}" ya tiene socios de ejemplo. Para recargarlos: npm run seed:demo:borrar y después npm run seed:demo`);
  process.exit(1);
}

// Generador pseudoaleatorio con semilla fija: siempre genera los mismos datos.
let seed = 20261130;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pad = (n) => String(n).padStart(2, "0");
const sinTildes = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const NOMBRES = ["Lucía", "Martín", "Valentina", "Diego", "Sofía", "Federico", "Camila", "Nicolás", "Florencia", "Santiago", "Agustina", "Joaquín", "Micaela", "Matías", "Natalia", "Gonzalo", "Carolina", "Sebastián", "Paula", "Rodrigo", "Andrea", "Facundo", "Victoria", "Bruno", "Lorena", "Emiliano", "Mariana", "Ignacio", "Silvia", "Tomás", "Graciela", "Pablo"];
const APELLIDOS = ["Fernández", "Rodríguez", "González", "Pereira", "Silva", "Martínez", "García", "Sosa", "López", "Suárez", "Méndez", "Acosta", "Cabrera", "Núñez", "Olivera", "Castro", "Díaz", "Ramírez", "Techera", "Bentancor", "Píriz", "Correa", "De León", "Viera", "Cardozo", "Ferreira", "Rocha", "Machado"];
const NOTAS = ["Prefiere pagar por transferencia", "Viene martes y jueves de noche", "Descuento familiar con su hermano", "Avisar por WhatsApp antes de cobrar", "Certificado médico vence en marzo", "Paga a fin de mes, cobra el 30", ""];

/** Cédula uruguaya con dígito verificador correcto: 7 dígitos + DV. */
function cedula() {
  const base = String(between(1500000, 6200000));
  const pesos = [2, 9, 8, 7, 6, 3, 4];
  const suma = [...base].reduce((acc, d, i) => acc + Number(d) * pesos[i], 0);
  return base + ((10 - (suma % 10)) % 10);
}

// Planes de ejemplo (si ya existe uno con ese nombre, se reutiliza)
const planPorPrecio = new Map();
for (const [precio, p] of Object.entries(NOMBRES_POR_PRECIO)) {
  const nombreKey = p.nombre.toLocaleLowerCase("es");
  let plan = await plans.findOne({ nombreKey });
  if (!plan) {
    const doc = { ...p, nombreKey, precio: Number(precio), activo: true, demo: true, createdAt: new Date(), updatedAt: new Date() };
    plan = { _id: (await plans.insertOne(doc)).insertedId, ...doc };
  }
  planPorPrecio.set(Number(precio), plan);
}

const hoy = today();
const actual = hoy.slice(0, 7);
const diaHoy = Number(hoy.slice(8, 10));

// Perfiles: cuántos de cada tipo y cómo pagan.
const PERFILES = [
  ...Array(17).fill("puntual"), // al día
  ...Array(4).fill("nuevo"), // se inscribió hace pocos días y todavía no pagó → pendiente
  ...Array(4).fill("atrasado"), // debe el mes actual → moroso (1 mes)
  ...Array(3).fill("moroso"), // debe 2-4 meses
  ...Array(2).fill("baja"), // dado de baja
];

const docs = new Set();
const nombresUsados = new Set();
const socios = [];
const pagos = [];
const ahora = new Date();

for (const perfil of PERFILES) {
  let nombre, apellido;
  do {
    nombre = pick(NOMBRES);
    apellido = pick(APELLIDOS);
  } while (nombresUsados.has(nombre + apellido));
  nombresUsados.add(nombre + apellido);
  let documento;
  do documento = cedula();
  while (docs.has(documento));
  docs.add(documento);

  // Fecha de alta: los "nuevos", en los últimos 8 días; el resto, entre 2 y 14 meses atrás.
  let fechaAlta;
  if (perfil === "nuevo") {
    const d = new Date(`${hoy}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - between(0, 8));
    fechaAlta = d.toISOString().slice(0, 10);
  } else {
    fechaAlta = `${addMonths(actual, -between(2, 14))}-${pad(between(1, 28))}`;
  }

  const plan = planPorPrecio.get(pick([1200, 1500, 1500, 1500, 1800, 2000]));
  const cuotaMensual = plan.precio;
  const anioNac = between(1958, 2008);
  const tieneEmail = rand() < 0.75;
  const nota = rand() < 0.35 ? pick(NOTAS) : "";

  const socio = {
    nombre,
    apellido,
    documento,
    fechaNacimiento: rand() < 0.8 ? `${anioNac}-${pad(between(1, 12))}-${pad(between(1, 28))}` : null,
    email: tieneEmail ? `${sinTildes(nombre)}.${sinTildes(apellido).replace(/\s/g, "")}${between(1, 99)}@ejemplo.com.uy` : null,
    telefono: `09${between(1, 9)} ${between(100, 999)} ${between(100, 999)}`,
    fechaAlta,
    planId: plan._id,
    cuotaMensual,
    notas: nota || null,
    estado: perfil === "baja" ? "inactivo" : "activo",
    demo: true,
    createdAt: ahora,
    updatedAt: ahora,
  };
  socios.push(socio);

  // Meses que pagó, según el perfil.
  const meses = periodosEntre(fechaAlta.slice(0, 7), actual);
  const impagos =
    perfil === "nuevo" ? meses.length :
    perfil === "atrasado" ? 1 :
    perfil === "moroso" ? between(2, 4) :
    perfil === "baja" ? meses.length - between(1, Math.max(1, meses.length - 1)) : // pagó un tiempo y dejó
    0;
  const pagados = meses.slice(0, Math.max(0, meses.length - impagos));
  for (const periodo of pagados) {
    // Paga entre el 1 y el 12 del mes (a veces tarde); nunca en el futuro.
    let dia = rand() < 0.85 ? between(1, 10) : between(11, 25);
    if (periodo === actual) dia = Math.min(dia, diaHoy);
    const fechaPago = `${periodo}-${pad(dia)}`;
    pagos.push({
      socio,
      periodo,
      monto: dia > 15 && rand() < 0.5 ? cuotaMensual + 100 : cuotaMensual, // recargo por pagar tarde
      fechaPago: fechaPago < fechaAlta ? fechaAlta : fechaPago,
      medio: rand() < 0.6 ? "efectivo" : rand() < 0.9 ? "transferencia" : "otro",
      nota: dia > 15 ? "Pagó con atraso" : null,
      demo: true,
      createdAt: ahora,
    });
  }
}

const { insertedIds } = await members.insertMany(socios);
socios.forEach((s, i) => (s._id = insertedIds[i]));
const docsPagos = pagos.map(({ socio, ...p }) => ({ ...p, memberId: socio._id }));
if (docsPagos.length) await payments.insertMany(docsPagos);

const resumen = PERFILES.reduce((acc, p) => ({ ...acc, [p]: (acc[p] || 0) + 1 }), {});
console.log(`Base "${dbName}": ${socios.length} socios de ejemplo y ${docsPagos.length} pagos cargados.`);
console.log("Perfiles:", resumen);
process.exit(0);
