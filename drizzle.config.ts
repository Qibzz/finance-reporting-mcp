import * as nextEnvModule from "@next/env";
import { defineConfig } from "drizzle-kit";

// Muat DATABASE_URL dari .env* (drizzle-kit tidak memuat .env otomatis)
const { loadEnvConfig } = ((nextEnvModule as unknown as { default?: typeof nextEnvModule }).default ??
  nextEnvModule) as typeof nextEnvModule;
loadEnvConfig(process.cwd());

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
