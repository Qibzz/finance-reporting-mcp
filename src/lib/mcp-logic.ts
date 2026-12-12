import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createId } from "@paralleldrive/cuid2";
import { and, desc, eq, gte, lt, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  financialReports,
  reportCategoryEnum,
  reportStatusEnum,
  reportTypeEnum,
  users,
} from "@/db";

/**
 * Definisi tools MCP Finance Reporting + query Drizzle.
 * Data selalu difilter milik user yang login; role ADMIN boleh melihat semua.
 */

export const PLATFORM_NAME = "Finance Reporting";

/** Tool yang butuh login (Lazy Auth di /api/mcp memeriksa daftar ini). */
export const PROTECTED_TOOLS: string[] = [
  "list_reports",
  "get_financial_summary",
  "create_report",
];

export const PUBLIC_TOOLS: string[] = ["get_app_info"];

export interface McpContext {
  userId: string | null;
  baseUrl: string;
}

type Viewer = { id: string; role: "ADMIN" | "USER"; name: string | null; email: string };

class AuthRequiredError extends Error {
  constructor() {
    super("Login diperlukan. Hubungkan akun Finance Reporting melalui OAuth terlebih dahulu.");
  }
}

async function getViewer(ctx: McpContext): Promise<Viewer> {
  if (!ctx.userId) throw new AuthRequiredError();
  const user = await db.query.users.findFirst({
    columns: { id: true, role: true, name: true, email: true },
    where: eq(users.id, ctx.userId),
  });
  if (!user) throw new AuthRequiredError();
  return user;
}

/** Rentang tanggal [start, end) dalam UTC (konsisten dengan penyimpanan `new Date("YYYY-MM-DD")`). */
function periodRange(year?: number, month?: number) {
  if (!year && !month) return null;
  const y = year ?? new Date().getUTCFullYear();
  if (month) {
    return { start: new Date(Date.UTC(y, month - 1, 1)), end: new Date(Date.UTC(y, month, 1)) };
  }
  return { start: new Date(Date.UTC(y, 0, 1)), end: new Date(Date.UTC(y + 1, 0, 1)) };
}

function periodLabel(year?: number, month?: number) {
  if (!year && !month) return "Semua periode";
  const y = year ?? new Date().getUTCFullYear();
  return month ? `${y}-${String(month).padStart(2, "0")}` : `${y}`;
}

function json(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function toolError(message: string) {
  return { content: [{ type: "text" as const, text: message }], isError: true };
}

function serializeReport(r: typeof financialReports.$inferSelect & { user?: { id: string; name: string | null; email: string } | null }) {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    type: r.type,
    amount: r.amount,
    date: r.date.toISOString().slice(0, 10),
    status: r.status,
    category: r.category,
    notes: r.notes,
    userId: r.userId,
    owner: r.user ? { name: r.user.name, email: r.user.email } : undefined,
    createdAt: r.createdAt.toISOString(),
  };
}

const yearSchema = z.number().int().min(2000).max(2100);
const monthSchema = z.number().int().min(1).max(12);

export function createMcpServer(ctx: McpContext): McpServer {
  const server = new McpServer({ name: "finance-reporting-mcp", version: "1.0.0" });

  /* ------------------------------ PUBLIC TOOL ------------------------------ */
  server.registerTool(
    "get_app_info",
    {
      title: "Info Aplikasi Finance Reporting",
      description:
        "Gunakan saat user bertanya 'aplikasi ini bisa apa', ingin tahu tentang platform Finance Reporting, atau daftar tool yang tersedia. Tidak perlu login.",
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () =>
      json({
        name: PLATFORM_NAME,
        description:
          "Platform pelaporan keuangan perusahaan: mencatat laporan pendapatan (INCOME) dan pengeluaran (EXPENSE), status persetujuan, kategori, serta ringkasan laba/rugi per periode.",
        roles: ["ADMIN (melihat semua laporan)", "USER (hanya laporan miliknya)"],
        authenticated: Boolean(ctx.userId),
        app_url: ctx.baseUrl,
        tools: [
          { name: "get_app_info", access: "public", summary: "Info platform & daftar tool." },
          { name: "list_reports", access: "login", summary: "Daftar laporan keuangan (filter tahun/bulan/tipe/status/kategori)." },
          { name: "get_financial_summary", access: "login", summary: "Ringkasan pendapatan, pengeluaran, dan laba/rugi satu periode." },
          { name: "create_report", access: "login", summary: "Membuat laporan keuangan baru." },
        ],
        enums: {
          type: reportTypeEnum.enumValues,
          status: reportStatusEnum.enumValues,
          category: reportCategoryEnum.enumValues,
        },
      }),
  );

  /* ----------------------------- PROTECTED TOOLS ---------------------------- */
  server.registerTool(
    "list_reports",
    {
      title: "Daftar Laporan Keuangan",
      description:
        "Gunakan saat user ingin melihat/mencari daftar laporan keuangan (pendapatan/pengeluaran), misalnya 'laporan bulan Maret 2026' atau '10 pengeluaran terakhir'. Filter opsional: tahun, bulan, tipe, status, kategori, limit. Hanya membaca data. Butuh login.",
      inputSchema: {
        year: yearSchema.optional().describe("Tahun periode, mis. 2026"),
        month: monthSchema.optional().describe("Bulan 1-12 (jika tanpa tahun, dipakai tahun berjalan)"),
        type: z.enum(reportTypeEnum.enumValues).optional().describe("INCOME atau EXPENSE"),
        status: z.enum(reportStatusEnum.enumValues).optional(),
        category: z.enum(reportCategoryEnum.enumValues).optional(),
        limit: z.number().int().min(1).max(100).default(20).describe("Jumlah maksimum baris (default 20)"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ year, month, type, status, category, limit }) => {
      try {
        const viewer = await getViewer(ctx);
        const conditions: SQL[] = [];
        if (viewer.role !== "ADMIN") conditions.push(eq(financialReports.userId, viewer.id));
        const range = periodRange(year, month);
        if (range) {
          conditions.push(gte(financialReports.date, range.start), lt(financialReports.date, range.end));
        }
        if (type) conditions.push(eq(financialReports.type, type));
        if (status) conditions.push(eq(financialReports.status, status));
        if (category) conditions.push(eq(financialReports.category, category));

        const rows = await db.query.financialReports.findMany({
          where: conditions.length ? and(...conditions) : undefined,
          with: { user: { columns: { id: true, name: true, email: true } } },
          orderBy: desc(financialReports.date),
          limit: limit ?? 20,
        });

        return json({
          period: periodLabel(year, month),
          scope: viewer.role === "ADMIN" ? "all_users" : "own_reports",
          count: rows.length,
          reports: rows.map(serializeReport),
        });
      } catch (e) {
        return toolError(e instanceof Error ? e.message : "Gagal mengambil laporan");
      }
    },
  );

  server.registerTool(
    "get_financial_summary",
    {
      title: "Ringkasan Keuangan Periode",
      description:
        "Gunakan saat user menanyakan total pendapatan, total pengeluaran, laba/rugi, atau rekap per kategori untuk satu periode (tahun atau bulan tertentu). Default: tahun berjalan. Hanya membaca data. Butuh login.",
      inputSchema: {
        year: yearSchema.optional().describe("Tahun periode (default tahun berjalan)"),
        month: monthSchema.optional().describe("Bulan 1-12 (opsional)"),
        status: z
          .enum(reportStatusEnum.enumValues)
          .optional()
          .describe("Opsional: hanya hitung laporan dengan status ini, mis. APPROVED"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ year, month, status }) => {
      try {
        const viewer = await getViewer(ctx);
        const y = year ?? new Date().getUTCFullYear();
        const range = periodRange(y, month)!;
        const conditions: SQL[] = [
          gte(financialReports.date, range.start),
          lt(financialReports.date, range.end),
        ];
        if (viewer.role !== "ADMIN") conditions.push(eq(financialReports.userId, viewer.id));
        if (status) conditions.push(eq(financialReports.status, status));
        const where = and(...conditions);

        const [totals] = await db
          .select({
            totalIncome: sql<number>`coalesce(sum(case when ${financialReports.type} = 'INCOME' then ${financialReports.amount} else 0 end), 0)`.mapWith(Number),
            totalExpense: sql<number>`coalesce(sum(case when ${financialReports.type} = 'EXPENSE' then ${financialReports.amount} else 0 end), 0)`.mapWith(Number),
            reportCount: sql<number>`count(*)`.mapWith(Number),
          })
          .from(financialReports)
          .where(where);

        const byCategory = await db
          .select({
            category: financialReports.category,
            type: financialReports.type,
            total: sql<number>`coalesce(sum(${financialReports.amount}), 0)`.mapWith(Number),
            count: sql<number>`count(*)`.mapWith(Number),
          })
          .from(financialReports)
          .where(where)
          .groupBy(financialReports.category, financialReports.type);

        const byStatus = await db
          .select({
            status: financialReports.status,
            count: sql<number>`count(*)`.mapWith(Number),
          })
          .from(financialReports)
          .where(where)
          .groupBy(financialReports.status);

        const net = totals.totalIncome - totals.totalExpense;
        return json({
          period: periodLabel(y, month),
          scope: viewer.role === "ADMIN" ? "all_users" : "own_reports",
          statusFilter: status ?? "ALL",
          totalIncome: totals.totalIncome,
          totalExpense: totals.totalExpense,
          netProfit: net,
          result: net >= 0 ? "LABA" : "RUGI",
          reportCount: totals.reportCount,
          byCategory: byCategory.map((c) => ({ ...c, category: c.category ?? "TANPA_KATEGORI" })),
          byStatus,
        });
      } catch (e) {
        return toolError(e instanceof Error ? e.message : "Gagal menghitung ringkasan");
      }
    },
  );

  server.registerTool(
    "create_report",
    {
      title: "Buat Laporan Keuangan",
      description:
        "Gunakan saat user meminta mencatat/menambahkan laporan keuangan baru (pendapatan atau pengeluaran). MENGUBAH DATA: membuat satu baris laporan baru milik user yang login dan mengembalikan data yang dibuat. Status default DRAFT; hanya ADMIN yang boleh langsung membuat status APPROVED/REJECTED. Butuh login.",
      inputSchema: {
        title: z.string().trim().min(3).max(200).describe("Judul laporan"),
        type: z.enum(reportTypeEnum.enumValues).describe("INCOME (pendapatan) atau EXPENSE (pengeluaran)"),
        amount: z.number().positive().max(1e15).describe("Nominal dalam Rupiah, > 0"),
        date: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal YYYY-MM-DD")
          .optional()
          .describe("Tanggal transaksi YYYY-MM-DD (default hari ini)"),
        category: z.enum(reportCategoryEnum.enumValues).optional(),
        status: z.enum(reportStatusEnum.enumValues).default("DRAFT"),
        description: z.string().max(2000).optional(),
        notes: z.string().max(2000).optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ title, type, amount, date, category, status, description, notes }) => {
      try {
        const viewer = await getViewer(ctx);
        const finalStatus = status ?? "DRAFT";
        if (viewer.role !== "ADMIN" && (finalStatus === "APPROVED" || finalStatus === "REJECTED")) {
          return toolError("Hanya ADMIN yang boleh membuat laporan dengan status APPROVED/REJECTED.");
        }
        const reportDate = date ? new Date(date) : new Date(new Date().toISOString().slice(0, 10));
        if (Number.isNaN(reportDate.getTime())) return toolError("Tanggal tidak valid.");

        const [created] = await db
          .insert(financialReports)
          .values({
            id: createId(),
            title,
            description: description ?? null,
            type,
            amount,
            date: reportDate,
            status: finalStatus,
            category: category ?? null,
            userId: viewer.id,
            notes: notes ?? null,
          })
          .returning();

        return json({ message: "Laporan berhasil dibuat.", report: serializeReport(created) });
      } catch (e) {
        return toolError(e instanceof Error ? e.message : "Gagal membuat laporan");
      }
    },
  );

  return server;
}
