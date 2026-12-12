'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useAuthStore } from '@/hooks/use-auth-store';

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const login = useAuthStore((state) => state.login);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, password }),
      });

      if (!response.ok) {
        const error = await response.json();
        alert(error.error || 'Registrasi gagal');
        return;
      }

      const user = await response.json();
      login(user);
      router.push('/dashboard');
    } catch {
      alert('Terjadi kesalahan saat registrasi');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4 py-12 relative overflow-hidden">
      <div className="absolute inset-0 -z-10 opacity-[0.04] pointer-events-none">
        <div className="w-full h-full bg-[radial-gradient(#16a34a_0.5px,transparent_0.5px)] bg-[length:24px_24px]"></div>
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="flex justify-center items-center gap-3 mb-2">
            <Image src="/logo.png" alt="Koding Keliling" width={48} height={48} className="rounded-xl object-contain" />
            <div className="text-left">
              <h1 className="text-2xl font-bold text-primary tracking-tight leading-none">Koding Keliling</h1>
              <p className="text-xs text-on-surface-variant">Pelaporan Keuangan</p>
            </div>
          </div>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 md:p-8 shadow-sm">
          <div className="space-y-6">
            <header>
              <h2 className="text-xl font-semibold text-on-surface">Buat akun baru</h2>
              <p className="text-sm text-on-surface-variant">Daftarkan diri Anda ke sistem</p>
            </header>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[12px] font-semibold uppercase tracking-wider text-on-surface-variant" htmlFor="name">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-lg">person</span>
                  <input
                    id="name"
                    type="text"
                    className="w-full pl-10 pr-4 py-2.5 bg-surface border border-outline-variant rounded-xl focus:ring-2 focus:ring-secondary/30 focus:border-secondary outline-none transition-all text-sm"
                    placeholder="Nama Lengkap"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-semibold uppercase tracking-wider text-on-surface-variant" htmlFor="reg-email">
                  Email
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-lg">mail</span>
                  <input
                    id="reg-email"
                    type="email"
                    className="w-full pl-10 pr-4 py-2.5 bg-surface border border-outline-variant rounded-xl focus:ring-2 focus:ring-secondary/30 focus:border-secondary outline-none transition-all text-sm"
                    placeholder="nama@kodingkeliling.id"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-semibold uppercase tracking-wider text-on-surface-variant" htmlFor="reg-password">
                  Password
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-lg">lock</span>
                  <input
                    id="reg-password"
                    type="password"
                    className="w-full pl-10 pr-4 py-2.5 bg-surface border border-outline-variant rounded-xl focus:ring-2 focus:ring-secondary/30 focus:border-secondary outline-none transition-all text-sm"
                    placeholder="Min. 8 karakter"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-secondary text-on-secondary py-2.5 rounded-xl text-sm font-bold hover:bg-on-secondary-container transition-all active:scale-[0.98] mt-2 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? 'Mendaftar...' : 'Daftar Sekarang'}
                <span className="material-symbols-outlined text-lg">app_registration</span>
              </button>
            </form>

            <footer className="pt-4 border-t border-outline-variant text-center">
              <p className="text-sm text-on-surface-variant">
                Sudah punya akun?{' '}
                <Link href="/login" className="text-primary font-bold hover:underline transition-colors">
                  Masuk
                </Link>
              </p>
            </footer>
          </div>
        </div>
      </div>
    </main>
  );
}
