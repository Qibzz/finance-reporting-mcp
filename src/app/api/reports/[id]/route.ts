import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, financialReports } from "@/db";

function getUserFromRequest(req: NextRequest): string | null {
  return req.headers.get("x-user-id");
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const report = await db.query.financialReports.findFirst({
      where: eq(financialReports.id, id),
      with: {
        user: { columns: { id: true, name: true, email: true } },
      },
    });

    if (!report) {
      return NextResponse.json(
        { error: "Laporan tidak ditemukan" },
        { status: 404 },
      );
    }

    return NextResponse.json(report);
  } catch {
    return NextResponse.json(
      { error: "Gagal mengambil laporan" },
      { status: 500 },
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const userId = getUserFromRequest(req) || body.userId || null;
    if (!userId)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { title, description, type, amount, date, status, category, notes } =
      body;

    const updates: Partial<typeof financialReports.$inferInsert> = {};
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (type !== undefined) updates.type = type;
    if (amount !== undefined) updates.amount = parseFloat(amount);
    if (date !== undefined) updates.date = new Date(date);
    if (status !== undefined) updates.status = status;
    if (category !== undefined) updates.category = category || null;
    if (notes !== undefined) updates.notes = notes;

    const [report] = await db
      .update(financialReports)
      .set(updates)
      .where(eq(financialReports.id, id))
      .returning();

    if (!report) {
      return NextResponse.json(
        { error: "Laporan tidak ditemukan" },
        { status: 404 },
      );
    }

    return NextResponse.json(report);
  } catch {
    return NextResponse.json(
      { error: "Gagal mengupdate laporan" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    let userId = getUserFromRequest(req);
    if (!userId) {
      try {
        const body = await req.json();
        userId = body.userId || null;
      } catch {
        /* no body */
      }
    }
    if (!userId)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await db.delete(financialReports).where(eq(financialReports.id, id));
    return NextResponse.json({ message: "Laporan berhasil dihapus" });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus laporan" },
      { status: 500 },
    );
  }
}