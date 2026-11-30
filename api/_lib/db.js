import { MongoClient } from "mongodb";

// En serverless cada instancia reutiliza el mismo cliente entre invocaciones.
// Se guarda en globalThis para sobrevivir también a los reloads del dev server.
const CACHE_KEY = Symbol.for("useradmin.mongo");

async function ensureIndexes(db) {
  await Promise.all([
    db.collection("members").createIndex({ documento: 1 }, { unique: true }),
    db.collection("members").createIndex({ apellido: 1, nombre: 1 }),
    db.collection("payments").createIndex({ memberId: 1, periodo: 1 }, { unique: true }),
    db.collection("payments").createIndex({ periodo: 1 }),
  ]);
}

export function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Falta la variable de entorno MONGODB_URI");

  if (!globalThis[CACHE_KEY]) {
    const client = new MongoClient(uri, { maxPoolSize: 5 });
    globalThis[CACHE_KEY] = client
      .connect()
      .then(async (c) => {
        const db = c.db(process.env.MONGODB_DB || "useradmin");
        await ensureIndexes(db);
        return db;
      })
      .catch((err) => {
        // Si falla la conexión, no dejamos cacheada la promesa rechazada.
        globalThis[CACHE_KEY] = null;
        throw err;
      });
  }
  return globalThis[CACHE_KEY];
}
