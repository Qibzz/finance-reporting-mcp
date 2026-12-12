'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/hooks/use-auth-store';
import {
  useReports, useCreateReport, useUpdateReport, useDeleteReport,
} from '@/hooks/use-reports';
import { formatCurrency, formatDate, cn } from '@/lib/utils';
import Sidebar from '@/components/layout/sidebar';
import TopNav from '@/components/layout/top-nav';
import {
  FinancialReport, ReportType, ReportStatus, ReportCategory,
  REPORT_CATEGORIES, REPORT_CATEGORY_LABEL,
} from '@/types';
import { TableRowsSkeleton } from '@/components/ui/skeleton';

const STATUS_LABEL: Record<ReportStatus, string> = {
  DRAFT: 'Draf', SUBMITTED: 'Diajukan', APPROVED: 'Disetujui', REJECTED: 'Ditolak',
};
const STATUS_COLOR: Record<ReportStatus, string> = {
  DRAFT: 'bg-surface-container text-on-surface-variant',
  SUBMITTED: 'bg-secondary-container text-on-secondary-container',
  APPROVED: 'bg-surface-container-high text-secondary',
  REJECTED: 'bg-error-container text-error',
};

const emptyForm = {
  title: '', description: '', type: 'INCOME' as ReportType,
  amount: 0,
  amountDisplay: '',
  date: new Date().toISOString().split('T')[0],
  status: 'DRAFT' as ReportStatus,
  category: '' as ReportCategory | '',
  notes: '',
};

function formatAmountInput(val: string): { raw: number; display: string } {
  const digits = val.replace(/\D/g, '');
  const raw = parseInt(digits || '0', 10);
  const display = raw === 0 && digits === '' ? '' : raw.toLocaleString('id-ID');
  return { raw, display };
}

export default function ReportsPage() {
  const { user } = useAuthStore();
  const router = useRouter();

  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const { data: reports = [], isLoading } = useReports({
    type: typeFilter || undefined, status: statusFilter || undefined, search: search || undefined,
  });
  const createReport = useCreateReport();
  const updateReport = useUpdateReport();
  const deleteReport = useDeleteReport();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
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

  const openCreate = () => { setForm(emptyForm); setEditingId(null); setShowForm(true); };
  const openEdit = (r: FinancialReport) => {
    const rawAmount = r.amount;
    setForm({
      title: r.title, description: r.description || '',
      type: r.type,
      amount: rawAmount,
      amountDisplay: rawAmount.toLocaleString('id-ID'),
      date: new Date(r.date).toISOString().split('T')[0],
      status: r.status,
      category: r.category || '',
      notes: r.notes || '',
    });
    setEditingId(r.id); setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      amount: form.amount,
      date: new Date(form.date),
      category: form.category || null,
    };
    try {
      if (editingId) {
        await updateReport.mutateAsync({ id: editingId, data: payload });
      } else {
        await createReport.mutateAsync(payload);
      }
      setShowForm(false); setForm(emptyForm); setEditingId(null);
    } catch { alert('Gagal menyimpan laporan'); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Hapus laporan ini?')) return;
    try { await deleteReport.mutateAsync(id); }
    catch { alert('Gagal menghapus laporan'); }
  };

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main className="md:ml-64 min-h-screen pb-16 md:pb-0">
        <TopNav title="Laporan Keuangan" />
        <div className="px-4 md:px-8 py-8 max-w-7xl mx-auto">

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-bold text-on-background">Laporan</h2>
              <p className="text-on-surface-variant text-sm mt-1">Kelola pemasukan dan pengeluaran</p>
            </div>
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-bold hover:bg-primary-container transition-colors"
            >
              <span className="material-symbols-outlined text-lg">add</span>
              Tambah Laporan
            </button>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3 mb-6">
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-lg">search</span>
              <input
                type="text" placeholder="Cari laporan..."
                className="w-full pl-10 pr-4 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-xl text-sm outline-none focus:border-secondary"
                value={search} onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-xl text-sm outline-none focus:border-secondary"
              value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">Semua tipe</option>
              <option value="INCOME">Pemasukan</option>
              <option value="EXPENSE">Pengeluaran</option>
            </select>
            <select
              className="px-3 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-xl text-sm outline-none focus:border-secondary"
              value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Semua status</option>
              {(Object.keys(STATUS_LABEL) as ReportStatus[]).map(s => (
                <option key={s} value={s}>{STATUS_LABEL[s]}</option>
              ))}
            </select>
          </div>

          {/* Table */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl overflow-hidden">
            {isLoading ? (
              <div className="p-4"><TableRowsSkeleton rows={5} /></div>
            ) : reports.length === 0 ? (
              <div className="p-12 text-center">
                <span className="material-symbols-outlined text-4xl text-outline mb-2">receipt_long</span>
                <p className="text-on-surface-variant text-sm">Belum ada laporan</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-surface-container border-b border-outline-variant">
                    <tr>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Judul</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Tipe</th>
                      <th className="text-right px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Jumlah</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant hidden md:table-cell">Tanggal</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant hidden sm:table-cell">Status</th>
                      <th className="text-left px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant hidden lg:table-cell">Kategori</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {reports.map((r) => (
                      <tr key={r.id} className="hover:bg-surface-container transition-colors">
                        <td className="px-4 py-3">
                          <p className="font-medium text-on-surface">{r.title}</p>
                          {r.description && <p className="text-xs text-on-surface-variant truncate max-w-[200px]">{r.description}</p>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={cn(
                            'flex items-center gap-1 text-xs font-semibold w-fit',
                            r.type === 'INCOME' ? 'text-secondary' : 'text-error'
                          )}>
                            <span className="material-symbols-outlined text-sm">
                              {r.type === 'INCOME' ? 'arrow_upward' : 'arrow_downward'}
                            </span>
                            {r.type === 'INCOME' ? 'Pemasukan' : 'Pengeluaran'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className={cn('font-bold', r.type === 'INCOME' ? 'text-secondary' : 'text-error')}>
                            {r.type === 'INCOME' ? '+' : '-'}{formatCurrency(r.amount)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-on-surface-variant hidden md:table-cell">{formatDate(r.date)}</td>
                        <td className="px-4 py-3 hidden sm:table-cell">
                          <span className={cn('text-[11px] px-2 py-1 rounded-full font-medium', STATUS_COLOR[r.status])}>
                            {STATUS_LABEL[r.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3 hidden lg:table-cell">
                          {r.category ? (
                            <span className="text-xs px-2 py-1 rounded-full bg-surface-container text-on-surface-variant">
                              {REPORT_CATEGORY_LABEL[r.category]}
                            </span>
                          ) : (
                            <span className="text-xs text-outline">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => openEdit(r)}
                              className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-secondary transition-colors"
                              title="Edit"
                            >
                              <span className="material-symbols-outlined text-base">edit</span>
                            </button>
                            <button
                              onClick={() => handleDelete(r.id)}
                              className="p-1.5 rounded-lg text-on-surface-variant hover:bg-error-container hover:text-error transition-colors"
                              title="Hapus"
                            >
                              <span className="material-symbols-outlined text-base">delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-outline-variant sticky top-0 bg-surface-container-lowest">
              <h3 className="text-base font-semibold text-on-surface">
                {editingId ? 'Edit Laporan' : 'Tambah Laporan Baru'}
              </h3>
              <button onClick={() => setShowForm(false)} className="p-1 rounded-lg hover:bg-surface-container">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="col-span-2 space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Judul *</span>
                  <input
                    type="text" required
                    className="w-full px-3 py-2 bg-surface border border-outline-variant rounded-xl text-sm outline-none focus:border-secondary"
                    placeholder="Contoh: Pembayaran gaji Mei"
                    value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Tipe *</span>
                  <select
                    required
                    className="w-full px-3 py-2 bg-surface border border-outline-variant rounded-xl text-sm outline-none focus:border-secondary"
                    value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as ReportType })}
                  >
                    <option value="INCOME">Pemasukan</option>
                    <option value="EXPENSE">Pengeluaran</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Jumlah (Rp) *</span>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-xs font-semibold">Rp</span>
                    <input
                      type="text" required inputMode="numeric"
                      className="w-full pl-8 pr-3 py-2 bg-surface border border-outline-variant rounded-xl text-sm outline-none focus:border-secondary"
                      placeholder="0"
                      value={form.amountDisplay}
                      onChange={(e) => {
                        const { raw, display } = formatAmountInput(e.target.value);
                        setForm({ ...form, amount: raw, amountDisplay: display });
                      }}
                    />
                  </div>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Tanggal *</span>
                  <input
                    type="date" required
                    className="w-full px-3 py-2 bg-surface border border-outline-variant rounded-xl text-sm outline-none focus:border-secondary"
                    value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Status</span>
                  <select
                    className="w-full px-3 py-2 bg-surface border border-outline-variant rounded-xl text-sm outline-none focus:border-secondary"
                    value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ReportStatus })}
                  >
                    {(Object.keys(STATUS_LABEL) as ReportStatus[]).map(s => (
                      <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Kategori</span>
                  <select
                    className="w-full px-3 py-2 bg-surface border border-outline-variant rounded-xl text-sm outline-none focus:border-secondary"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as ReportCategory | '' })}
                  >
                    <option value="">Tanpa kategori</option>
                    {REPORT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{REPORT_CATEGORY_LABEL[c]}</option>
                    ))}
                  </select>
                </label>

                <label className="col-span-2 space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Deskripsi</span>
                  <textarea
                    rows={2}
                    className="w-full px-3 py-2 bg-surface border border-outline-variant rounded-xl text-sm outline-none focus:border-secondary resize-none"
                    placeholder="Deskripsi singkat..."
                    value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </label>

                <label className="col-span-2 space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Catatan</span>
                  <textarea
                    rows={2}
                    className="w-full px-3 py-2 bg-surface border border-outline-variant rounded-xl text-sm outline-none focus:border-secondary resize-none"
                    placeholder="Catatan tambahan..."
                    value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  />
                </label>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button" onClick={() => setShowForm(false)}
                  className="flex-1 py-2.5 border border-outline-variant rounded-xl text-sm text-on-surface-variant hover:bg-surface-container transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createReport.isPending || updateReport.isPending}
                  className="flex-1 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-bold hover:bg-primary-container transition-colors disabled:opacity-60"
                >
                  {createReport.isPending || updateReport.isPending ? 'Menyimpan...' : 'Simpan Laporan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
