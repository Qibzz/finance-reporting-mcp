/**
 * Jalankan migrasi Drizzle (folder ./drizzle) tanpa drizzle-kit / prompt interaktif.
 * Cocok untuk hosting (cPanel terminal):  npm run db:migrate
 *
 * DATABASE_URL dibaca dari environment, atau dari file .env / .env.production / .env.local
 * (dimuat dengan @next/env, loader yang sama dengan Next.js).
 */
import nextEnv from "@next/env";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

nextEnv.loadEnvConfig(process.cwd());

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("❌ DATABASE_URL is not set");
  process.exit(1);
}

const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });

try {
  console.log("⏳ Running migrations...");
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  console.log("✅ Migrations applied");
} catch (err) {
  console.error("❌ Migration failed:", err);
  process.exitCode = 1;
} finally {
  await client.end();
}
