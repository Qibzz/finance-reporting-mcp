'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/hooks/use-auth-store';
import { useStats } from '@/hooks/use-reports';
import { formatCurrency, formatDate, cn } from '@/lib/utils';
import Sidebar from '@/components/layout/sidebar';
import TopNav from '@/components/layout/top-nav';
import { FinancialReport } from '@/types';
import { StatCardsSkeleton, TrendChartSkeleton, RecentReportsSkeleton } from '@/components/ui/skeleton';

interface Stats {
  totalReports: number;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  recentReports: FinancialReport[];
  trends: { month: string; income: number; expense: number }[];
  statusCounts: { status: string; _count: { status: number } }[];
}

export default function DashboardPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const { data, isLoading } = useStats();
  const stats = data as Stats | undefined;
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => { setHydrated(true); }, []);

  useEffect(() => {
    if (hydrated && !user) router.push('/login');
  }, [hydrated, user, router]);

  if (!hydrated || !user) return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <span className="material-symbols-outlined animate-spin text-3xl text-on-surface-variant">progress_activity</span>
    </div>
  );

  const StatCard = ({
    title, value, icon, sub, color,
  }: { title: string; value: string; icon: string; sub?: string; color: string }) => (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', color)}>
          <span className="material-symbols-outlined text-[20px]">{icon}</span>
        </div>
      </div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant mb-1">{title}</p>
      <p className="text-2xl font-bold text-on-background">{value}</p>
      {sub && <p className="text-xs text-on-surface-variant mt-1">{sub}</p>}
    </div>
  );

  const statusLabel: Record<string, string> = {
    DRAFT: 'Draf', SUBMITTED: 'Diajukan', APPROVED: 'Disetujui', REJECTED: 'Ditolak',
  };
  const statusColor: Record<string, string> = {
    DRAFT: 'bg-surface-container text-on-surface-variant',
    SUBMITTED: 'bg-secondary-container text-on-secondary-container',
    APPROVED: 'bg-surface-container-high text-secondary',
    REJECTED: 'bg-error-container text-error',
  };

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main className="md:ml-64 min-h-screen pb-20 md:pb-0">
        <TopNav title="Dashboard" />
        <div className="px-4 md:px-8 py-8 max-w-7xl mx-auto">

          {/* Header */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-on-background">Selamat datang, {user.name || 'Pengguna'}</h2>
            <p className="text-on-surface-variant text-sm">Ringkasan keuangan perusahaan Koding Keliling</p>
          </div>

          {isLoading ? (
            <StatCardsSkeleton />
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <StatCard
                title="Total Laporan"
                value={String(stats?.totalReports || 0)}
                icon="receipt_long"
                color="bg-surface-container text-on-surface"
              />
              <StatCard
                title="Total Pemasukan"
                value={formatCurrency(stats?.totalIncome || 0)}
                icon="trending_up"
                color="bg-surface-container-high text-secondary"
              />
              <StatCard
                title="Total Pengeluaran"
                value={formatCurrency(stats?.totalExpense || 0)}
                icon="trending_down"
                color="bg-error-container text-error"
              />
              <StatCard
                title="Saldo Bersih"
                value={formatCurrency(stats?.netBalance || 0)}
                icon="account_balance_wallet"
                color={
                  (stats?.netBalance || 0) >= 0
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-error-container text-error'
                }
              />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Trend chart */}
            {isLoading ? (
              <div className="lg:col-span-2"><TrendChartSkeleton /></div>
            ) : (
            <div className="lg:col-span-2 bg-surface-container-lowest border border-outline-variant rounded-2xl p-6">
              <h3 className="text-base font-semibold text-on-surface mb-1">Tren Keuangan</h3>
              <p className="text-xs text-on-surface-variant mb-6">Perbandingan pemasukan dan pengeluaran 6 bulan terakhir</p>

                <div className="h-48 flex items-end justify-between gap-2">
                  {(stats?.trends || []).map((t, i) => {
                    const max = Math.max(...(stats?.trends || []).flatMap(x => [x.income, x.expense]), 1);
                    const incH = (t.income / max) * 100;
                    const expH = (t.expense / max) * 100;
                    return (
                      <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
                        <div className="w-full flex items-end justify-center gap-0.5 h-40">
                          <div
                            className="w-2/5 rounded-t bg-secondary opacity-80 group-hover:opacity-100 transition-all"
                            style={{ height: `${Math.max(incH, 4)}%` }}
                            title={`Pemasukan: ${formatCurrency(t.income)}`}
                          />
                          <div
                            className="w-2/5 rounded-t bg-error opacity-60 group-hover:opacity-100 transition-all"
                            style={{ height: `${Math.max(expH, 4)}%` }}
                            title={`Pengeluaran: ${formatCurrency(t.expense)}`}
                          />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-wide text-on-surface-variant">{t.month}</span>
                      </div>
                    );
                  })}
                </div>

              <div className="flex gap-4 mt-4">
                <span className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                  <span className="w-3 h-3 rounded bg-secondary" /> Pemasukan
                </span>
                <span className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                  <span className="w-3 h-3 rounded bg-error opacity-60" /> Pengeluaran
                </span>
              </div>
            </div>
            )}

            {/* Recent reports */}
            {isLoading ? (
              <RecentReportsSkeleton />
            ) : (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-on-surface">Laporan Terkini</h3>
                <a href="/reports" className="text-xs text-secondary hover:underline font-medium">Lihat semua</a>
              </div>

                <div className="space-y-3 flex-1">
                  {(stats?.recentReports || []).length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-32 text-on-surface-variant">
                      <span className="material-symbols-outlined text-3xl mb-2">receipt_long</span>
                      <p className="text-sm">Belum ada laporan</p>
                    </div>
                  ) : (
                    stats?.recentReports.map((r) => (
                      <div key={r.id} className="flex items-center gap-3 p-3 rounded-xl bg-surface-container hover:bg-surface-container-high transition-colors">
                        <div className={cn(
                          'w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0',
                          r.type === 'INCOME' ? 'bg-secondary-container' : 'bg-error-container'
                        )}>
                          <span className={cn('material-symbols-outlined text-sm', r.type === 'INCOME' ? 'text-secondary' : 'text-error')}>
                            {r.type === 'INCOME' ? 'arrow_upward' : 'arrow_downward'}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-on-surface truncate">{r.title}</p>
                          <p className="text-xs text-on-surface-variant">{formatDate(r.date)}</p>
                        </div>
                        <div className="text-right">
                          <p className={cn('text-sm font-bold', r.type === 'INCOME' ? 'text-secondary' : 'text-error')}>
                            {r.type === 'INCOME' ? '+' : '-'}{formatCurrency(r.amount)}
                          </p>
                          <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full', statusColor[r.status] || '')}>
                            {statusLabel[r.status] || r.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
            </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
