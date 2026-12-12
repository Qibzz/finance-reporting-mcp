import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, users } from "@/db";
import {
  SESSION_COOKIE,
  buildAuthorizeQuery,
  pickAuthorizeParams,
  validateAuthorizeParams,
  verifySessionValue,
} from "@/lib/mcp-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function hostOf(uri?: string) {
  try {
    return uri ? new URL(uri).host : "-";
  } catch {
    return "-";
  }
}

export default async function OAuthAuthorizePage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const params = pickAuthorizeParams((k) => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  });
  const query = buildAuthorizeQuery(params);
  const error = validateAuthorizeParams(params);

  const cookieStore = await cookies();
  const userId = verifySessionValue(cookieStore.get(SESSION_COOKIE)?.value);
  const user = userId
    ? await db.query.users.findFirst({
        columns: { id: true, name: true, email: true, role: true },
        where: eq(users.id, userId),
      })
    : null;

  // Belum login → pakai halaman login yang sudah ada, lalu kembali ke sini
  if (!error && !user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/oauth/authorize?${query}`)}`);
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md">
        <div className="flex justify-center items-center gap-3 mb-6">
          <Image src="/logo.png" alt="Koding Keliling" width={44} height={44} className="rounded-xl object-contain" />
          <div>
            <h1 className="text-xl font-bold text-primary leading-none">Finance Reporting</h1>
            <p className="text-xs text-on-surface-variant">Otorisasi aplikasi AI (MCP)</p>
          </div>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 md:p-8 shadow-sm space-y-5">
          {error ? (
            <>
              <h2 className="text-lg font-semibold text-on-surface">Permintaan tidak valid</h2>
              <p className="text-sm text-red-600">{error}</p>
            </>
          ) : (
            <>
              <header className="space-y-1">
                <h2 className="text-lg font-semibold text-on-surface">Izinkan akses ke akun Anda?</h2>
                <p className="text-sm text-on-surface-variant">
                  Aplikasi <b>{params.client_id ?? "mcp-default-client"}</b> ({hostOf(params.redirect_uri)}) meminta
                  akses ke data Finance Reporting Anda.
                </p>
              </header>

              <div className="rounded-xl bg-surface border border-outline-variant p-4 text-sm space-y-1">
                <p>
                  Masuk sebagai <b>{user?.name ?? user?.email}</b>{" "}
                  <span className="text-on-surface-variant">({user?.email} · {user?.role})</span>
                </p>
                <ul className="list-disc pl-5 text-on-surface-variant">
                  <li>Melihat daftar & ringkasan laporan keuangan</li>
                  <li>Membuat laporan keuangan baru atas nama Anda</li>
                </ul>
              </div>

              <form method="POST" action="/api/oauth/authorize" className="space-y-3">
                {Object.entries(params).map(([k, v]) => (
                  <input key={k} type="hidden" name={k} value={v} />
                ))}
                <div className="flex gap-3">
                  <button
                    type="submit"
                    name="decision"
                    value="deny"
                    className="flex-1 border border-outline-variant py-2.5 rounded-xl text-sm font-semibold hover:bg-surface transition-all"
                  >
                    Tolak
                  </button>
                  <button
                    type="submit"
                    name="decision"
                    value="approve"
                    className="flex-1 bg-primary text-on-primary py-2.5 rounded-xl text-sm font-bold hover:bg-primary-container transition-all"
                  >
                    Authorize
                  </button>
                </div>
              </form>

              <p className="text-xs text-center text-on-surface-variant">
                Bukan Anda?{" "}
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(`/oauth/authorize?${query}`)}`}
                  className="text-secondary font-bold hover:underline"
                >
                  Masuk dengan akun lain
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
