import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { createId } from "@paralleldrive/cuid2";
import {
  db,
  financialReports,
  type ReportCategory,
  type ReportStatus,
  type ReportType,
} from "@/db";

function getUserFromRequest(req: NextRequest): string | null {
  return req.headers.get("x-user-id");
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");
    const status = searchParams.get("status");
    const category = searchParams.get("category");
    const search = searchParams.get("search");

    const userId = getUserFromRequest(req);
    const conditions = [];

    if (userId) conditions.push(eq(financialReports.userId, userId));
    if (type) conditions.push(eq(financialReports.type, type as ReportType));
    if (status)
      conditions.push(eq(financialReports.status, status as ReportStatus));
    if (category)
      conditions.push(
        eq(financialReports.category, category as ReportCategory),
      );
    if (search) {
      conditions.push(
        or(
          ilike(financialReports.title, `%${search}%`),
          ilike(financialReports.description, `%${search}%`),
        )!,
      );
    }

    const reports = await db.query.financialReports.findMany({
      where: conditions.length ? and(...conditions) : undefined,
      with: {
        user: { columns: { id: true, name: true, email: true } },
      },
      orderBy: desc(financialReports.date),
    });

    return NextResponse.json(reports);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Gagal mengambil data laporan" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userId = getUserFromRequest(req) || body.userId || null;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { title, description, type, amount, date, status, category, notes } =
      body;

    if (!title || !type || !amount || !date) {
      return NextResponse.json(
        { error: "Field wajib tidak lengkap" },
        { status: 400 },
      );
    }

    const [report] = await db
      .insert(financialReports)
      .values({
        id: createId(),
        title,
        description,
        type,
        amount: parseFloat(amount),
        date: new Date(date),
        status: status || "DRAFT",
        category: category || null,
        userId,
        notes,
      })
      .returning();

    return NextResponse.json(report, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Gagal membuat laporan" },
      { status: 500 },
    );
  }
}