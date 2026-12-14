import dns from "node:dns";
import { MongoClient } from "mongodb";

// Algunos routers (ISPs de fibra GPON, comunes en Uruguay) anuncian un DNS por
// IPv6 link-local que el resolver de Node no puede usar, y eso rompe la
// resolución SRV de "mongodb+srv://". Forzamos un DNS público (igual que en
// Clara / escanerMan / WhatsApp).
dns.setServers(["8.8.8.8", "1.1.1.1"]);

// Orden alfabético en español: acentos y mayúsculas no alteran el orden (Álvaro va con la A).
export const ORDEN_ES = { locale: "es" };

// Si la URI no trae nombre de base (".../?retryWrites..."), el driver usaría "test".
const DB_POR_DEFECTO = "userAdmin";

// Conexión perezosa y cacheada en globalThis: sobrevive entre invocaciones de la
// misma instancia serverless y no abre una conexión nueva por request.
function getClientPromise() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Falta la variable de entorno MONGODB_URI");

  if (!globalThis.__mongoClientPromise) {
    const client = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 5000 });
    globalThis.__mongoClientPromise = client.connect().catch((err) => {
      // No dejar cacheada una conexión fallida: el próximo request reintenta.
      globalThis.__mongoClientPromise = undefined;
      throw err;
    });
  }
  return globalThis.__mongoClientPromise;
}

// El nombre de la base sale del path de la URI: mongodb+srv://.../userAdmin?...
export async function getDb() {
  const client = await getClientPromise();
  return client.options.dbName && client.options.dbName !== "test" ? client.db() : client.db(DB_POR_DEFECTO);
}

// Índices idempotentes; se crean una vez por cold start.
let indexesReady;
function ensureIndexes(db) {
  if (!indexesReady) {
    indexesReady = Promise.all([
      db.collection("members").createIndex({ documento: 1 }, { unique: true }),
      db.collection("members").createIndex({ nombre: 1, apellido: 1 }, { collation: ORDEN_ES }),
      db.collection("members").createIndex({ planId: 1 }),
      // Promos en curso que vencen (ver aplicarVencimientos en promos.js).
      db.collection("members").createIndex({ "promos.hasta": 1 }, { sparse: true }),
      db.collection("plans").createIndex({ nombreKey: 1 }, { unique: true }),
      db.collection("payments").createIndex({ memberId: 1, periodo: 1 }, { unique: true }),
      db.collection("payments").createIndex({ periodo: 1 }),
      // Equipo (staff): un integrante por email (ver emailKey en auth.js).
      db.collection("staff").createIndex({ emailKey: 1 }, { unique: true }),
      // Solicitudes de inscripción desde el formulario público (/inscripcion).
      db.collection("solicitudes").createIndex({ estado: 1, createdAt: -1 }),
      db.collection("solicitudes").createIndex({ ip: 1, createdAt: -1 }),
      db.collection("solicitudes").createIndex({ documento: 1, estado: 1 }),
    ]).catch((err) => {
      indexesReady = undefined;
      throw err;
    });
  }
  return indexesReady;
}

export async function getCollections() {
  const db = await getDb();
  await ensureIndexes(db);
  return {
    members: db.collection("members"),
    payments: db.collection("payments"),
    plans: db.collection("plans"),
    staff: db.collection("staff"),
    solicitudes: db.collection("solicitudes"),
  };
}
