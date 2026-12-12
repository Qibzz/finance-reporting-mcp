import * as nextEnvModule from "@next/env";
import bcrypt from "bcryptjs";
import { createId } from "@paralleldrive/cuid2";
import { eq } from "drizzle-orm";
import type { ReportCategory, ReportStatus, ReportType } from "./schema";

// Muat DATABASE_URL dari environment / .env* SEBELUM modul db di-import
// (src/db/index.ts membaca DATABASE_URL saat di-load).
// @next/env adalah CommonJS: ambil dari default export bila dijalankan via ESM (tsx)
const { loadEnvConfig } = ((nextEnvModule as unknown as { default?: typeof nextEnvModule }).default ??
  nextEnvModule) as typeof nextEnvModule;
loadEnvConfig(process.cwd());

type SampleReport = {
  title: string;
  type: ReportType;
  amount: number;
  date: string;
  category: ReportCategory;
  status: ReportStatus;
  description?: string;
};

const year = new Date().getUTCFullYear();
const sampleReports: SampleReport[] = [
  { title: "Pendapatan Workshop Next.js", type: "INCOME", amount: 45_000_000, date: `${year}-01-15`, category: "LAIN_LAIN", status: "APPROVED", description: "Workshop batch Januari" },
  { title: "Gaji Karyawan Januari", type: "EXPENSE", amount: 28_000_000, date: `${year}-01-28`, category: "GAJI_TUNJANGAN", status: "APPROVED" },
  { title: "Sewa Server & Hosting", type: "EXPENSE", amount: 3_500_000, date: `${year}-02-05`, category: "INFRASTRUKTUR", status: "APPROVED" },
  { title: "Kontrak Pengembangan Aplikasi", type: "INCOME", amount: 75_000_000, date: `${year}-02-20`, category: "LAIN_LAIN", status: "SUBMITTED" },
  { title: "Iklan Media Sosial", type: "EXPENSE", amount: 6_250_000, date: `${year}-03-03`, category: "MARKETING", status: "SUBMITTED" },
  { title: "Pembayaran PPh Badan", type: "EXPENSE", amount: 9_800_000, date: `${year}-03-25`, category: "PAJAK", status: "DRAFT" },
  { title: "Biaya Operasional Kantor", type: "EXPENSE", amount: 4_100_000, date: `${year}-04-10`, category: "OPERASIONAL", status: "DRAFT" },
  { title: "Investasi Perangkat Laptop", type: "EXPENSE", amount: 22_000_000, date: `${year}-04-18`, category: "INVESTASI", status: "APPROVED" },
];

async function main() {
  const { db, users, financialReports } = await import("./index");
  console.log("🌱 Seeding finance-app...");

  const email = "admin@kodingkeliling.com";
  const hashedPassword = await bcrypt.hash("Password123%", 10);

  const existing = await db.query.users.findFirst({
    where: eq(users.email, email),
  });

  let adminId: string;
  if (existing) {
    await db
      .update(users)
      .set({
        password: hashedPassword,
        name: "Admin Koding Keliling",
        role: "ADMIN",
      })
      .where(eq(users.id, existing.id));
    adminId = existing.id;
    console.log(`  ✓ Admin diperbarui: ${email}`);
  } else {
    adminId = createId();
    await db.insert(users).values({
      id: adminId,
      email,
      name: "Admin Koding Keliling",
      password: hashedPassword,
      role: "ADMIN",
    });
    console.log(`  ✓ Admin dibuat: ${email}`);
  }

  // Contoh laporan keuangan (hanya jika admin belum punya laporan → idempotent)
  const hasReports = await db.query.financialReports.findFirst({
    columns: { id: true },
    where: eq(financialReports.userId, adminId),
  });
  if (!hasReports) {
    await db.insert(financialReports).values(
      sampleReports.map((r) => ({
        id: createId(),
        title: r.title,
        description: r.description ?? null,
        type: r.type,
        amount: r.amount,
        date: new Date(r.date),
        status: r.status,
        category: r.category,
        userId: adminId,
      })),
    );
    console.log(`  ✓ ${sampleReports.length} contoh FinancialReport dibuat untuk admin`);
  } else {
    console.log("  • Admin sudah punya laporan, contoh data dilewati");
  }

  console.log(
    "  ✓ Kategori: GAJI_TUNJANGAN, OPERASIONAL, MARKETING, INFRASTRUKTUR, PAJAK, INVESTASI, LAIN_LAIN",
  );
  console.log("✅ Seeding selesai!");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
