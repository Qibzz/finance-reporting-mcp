"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/hooks/use-auth-store";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/layout/sidebar";
import TopNav from "@/components/layout/top-nav";

export default function SettingsPage() {
  const { user } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!user) {
      router.push("/login");
    }
  }, [user, router]);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main className="md:ml-64 min-h-screen pb-16 md:pb-0">
        <TopNav title="Pengaturan" />
        <div className="px-4 md:px-8 py-8 max-w-3xl">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-on-background">Pengaturan</h2>
            <p className="text-on-surface-variant text-sm mt-1">
              Kelola informasi akun Anda
            </p>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6">
            <h3 className="text-base font-semibold text-on-surface mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-xl">
                person
              </span>
              Profil Akun
            </h3>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center text-on-primary text-xl font-bold">
                {(user?.name || user?.email || "U").charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-semibold text-on-surface">
                  {user?.name || "Pengguna"}
                </p>
                <p className="text-sm text-on-surface-variant">{user?.email}</p>
                <span className="inline-block mt-1 text-xs px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-medium">
                  {user?.role === "ADMIN" ? "Administrator" : "User"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}