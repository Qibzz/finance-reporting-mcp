'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useAuthStore } from '@/hooks/use-auth-store';

interface TopNavProps {
  title?: string;
}

export default function TopNav({ title }: TopNavProps) {
  const { user, logout } = useAuthStore();

  return (
    <header className="sticky top-0 z-20 bg-surface-container-lowest border-b border-outline-variant">
      <div className="flex items-center justify-between px-4 md:px-8 h-14">
        {/* Mobile logo */}
        <Link href="/dashboard" className="flex md:hidden items-center gap-2">
          <Image src="/logo.png" alt="Koding Keliling" width={28} height={28} className="rounded object-contain" />
          <span className="text-sm font-bold text-primary">Koding Keliling</span>
        </Link>

        {/* Desktop title */}
        <div className="hidden md:block">
          {title && <h1 className="text-base font-semibold text-on-surface">{title}</h1>}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {user && (
            <>
              <span className="hidden md:block text-sm text-on-surface-variant">
                Halo, <span className="font-semibold text-on-surface">{user.name || user.email}</span>
              </span>
              <button
                onClick={logout}
                className="p-2 rounded-xl text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                title="Keluar"
              >
                <span className="material-symbols-outlined text-[20px]">logout</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
