import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db, financialReports } from "@/db";

export async function GET(req: NextRequest) {
  try {
    const userId = req.headers.get("x-user-id") || undefined;
    const userCondition = userId
      ? eq(financialReports.userId, userId)
      : undefined;

    const now = new Date();
    const trendsStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      countRow,
      typeSums,
      statusCounts,
      recentReports,
      categoryBreakdown,
      trendRows,
    ] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(financialReports)
        .where(userCondition),
      db
        .select({
          type: financialReports.type,
          sum: sql<number>`coalesce(sum(${financialReports.amount}), 0)`,
        })
        .from(financialReports)
        .where(userCondition)
        .groupBy(financialReports.type),
      db
        .select({
          status: financialReports.status,
          count: sql<number>`count(*)::int`,
        })
        .from(financialReports)
        .where(userCondition)
        .groupBy(financialReports.status),
      db.query.financialReports.findMany({
        where: userCondition,
        limit: 5,
        orderBy: desc(financialReports.createdAt),
      }),
      db
        .select({
          category: financialReports.category,
          sum: sql<number>`coalesce(sum(${financialReports.amount}), 0)`,
          count: sql<number>`count(*)::int`,
        })
        .from(financialReports)
        .where(userCondition)
        .groupBy(financialReports.category),
      db
        .select({
          type: financialReports.type,
          amount: financialReports.amount,
          date: financialReports.date,
        })
        .from(financialReports)
        .where(
          userCondition
            ? and(userCondition, gte(financialReports.date, trendsStart))
            : gte(financialReports.date, trendsStart),
        ),
    ]);

    const totalReports = countRow[0]?.count ?? 0;

    const totalIncome =
      typeSums.find((row) => row.type === "INCOME")?.sum ?? 0;
    const totalExpense =
      typeSums.find((row) => row.type === "EXPENSE")?.sum ?? 0;
    const netBalance = totalIncome - totalExpense;

    const statusCountsFormatted = statusCounts.map((row) => ({
      status: row.status,
      _count: { status: row.count },
    }));

    const categoryBreakdownFormatted = categoryBreakdown.map((row) => ({
      category: row.category,
      _sum: { amount: row.sum },
      _count: { id: row.count },
    }));

    const trends = [];
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);

      let income = 0;
      let expense = 0;
      for (const row of trendRows) {
        if (row.date >= date && row.date < nextMonth) {
          if (row.type === "INCOME") income += row.amount;
          else expense += row.amount;
        }
      }

      trends.push({
        month: date.toLocaleString("id-ID", { month: "short" }),
        income,
        expense,
      });
    }

    return NextResponse.json({
      totalReports,
      totalIncome,
      totalExpense,
      netBalance,
      statusCounts: statusCountsFormatted,
      recentReports,
      trends,
      categoryBreakdown: categoryBreakdownFormatted,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Gagal mengambil statistik" },
      { status: 500 },
    );
  }
}