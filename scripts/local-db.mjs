/**
 * Server PostgreSQL lokal berbasis PGlite (tanpa perlu install PostgreSQL sistem).
 * Data disimpan persisten di folder ./.pgdata (di-ignore git).
 *
 * Jalankan: npm run db:local
 * Connection string: postgresql://postgres:postgres@127.0.0.1:5433/postgres
 */
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const host = process.env.LOCAL_DB_HOST || "127.0.0.1";
const port = Number(process.env.LOCAL_DB_PORT || 5433);
const dataDir = path.resolve(process.cwd(), ".pgdata");

const db = await PGlite.create(dataDir);
const server = new PGLiteSocketServer({
  db,
  host,
  port,
  maxConnections: 20,
});

await server.start();
console.log(`✅ Local PGlite PostgreSQL listening on ${host}:${port}`);
console.log(`   Data dir : ${dataDir}`);
console.log(`   URL      : postgresql://postgres:postgres@${host}:${port}/postgres`);
console.log(`   Tip      : Set DATABASE_POOL_MAX=1 di .env saat memakai PGlite`);

let closing = false;
async function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(`\n⏹ Stopping local PGlite (${signal})...`);
  try {
    await server.stop();
    await db.close();
  } finally {
    process.exit(0);
  }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
