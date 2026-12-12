# Finance Reporting — MCP Server

Platform pelaporan keuangan (Next.js) yang bisa langsung dipakai dari **Claude / ChatGPT** lewat **Model Context Protocol (MCP)**. Cukup tempel satu URL di AI host, login sekali, lalu tanya saja: *"ringkasan laba/rugi bulan ini?"* atau *"catat pengeluaran iklan Rp3,5 juta"*.

🔗 **Live:** https://qween.my.id  ·  **MCP endpoint:** `https://qween.my.id/api/mcp`

> 🎁 Domain `qween.my.id` + hosting-nya **gratis dari DomaiNesia** lewat workshop *Devcode AI Workshop x DomaiNesia — "Bikin Aplikasimu AI-Ready! Build Your Own MCP Server"* (12 Des 2026, Deneva Hub). Terima kasih DomaiNesia & Devcode! 😆

---

## Kenapa project ini?

Aplikasi internal biasanya cuma bisa diakses lewat dashboard. Dengan MCP, data yang sama bisa ditanya dan diubah langsung dari chat AI — tanpa membuat ulang UI, tanpa membagikan API key manual, dan tetap aman karena tiap user login dengan akunnya sendiri (ADMIN lihat semua, USER hanya datanya).

## Arsitektur — "One-Link Solution"

```
Claude / ChatGPT ──► https://qween.my.id/api/mcp   (Streamable HTTP, stateless)
        │                    │
        │  tools/call protected tanpa token → 401 + WWW-Authenticate
        ▼                    ▼
 /.well-known/oauth-protected-resource  ──►  /.well-known/oauth-authorization-server
        │
        ├─ POST /api/oauth/register   (Dynamic Client Registration, tanpa Client ID manual)
        ├─ GET  /oauth/authorize      (halaman consent → login bila perlu)
        └─ POST /api/oauth/token      (authorization_code + PKCE S256, refresh token rotation)
                             │
                             ▼
                 PostgreSQL (Drizzle ORM) — tabel mcp_oauth_tokens
```

- **Streamable HTTP, stateless** — server & transport dibuat per request (`sessionIdGenerator: undefined`), aman walau proses hosting di-restart.
- **Lazy Auth** — tool publik jalan tanpa login; tool protected memicu OAuth otomatis.
- **OAuth 2.1 + PKCE S256 + DCR** — user cukup tempel URL, login muncul sendiri.

## Tools MCP

| Tool | Akses | Fungsi |
|---|---|---|
| `get_app_info` | publik | Info platform & daftar tool |
| `list_reports` | login, read-only | Daftar laporan (filter tahun/bulan/tipe/status/kategori) |
| `get_financial_summary` | login, read-only | Total pendapatan, pengeluaran, laba/rugi per periode + rincian kategori |
| `create_report` | login, menulis data | Membuat laporan baru (non-destructive) |

Semua input divalidasi dengan **zod**; tidak ada tool hapus/ubah user.

## Tech Stack

Next.js 16 (App Router, runtime Node.js) · TypeScript · `@modelcontextprotocol/sdk` · Drizzle ORM · PostgreSQL · Tailwind CSS · Hosting cPanel (Phusion Passenger) di DomaiNesia

## Menjalankan Lokal

```bash
npm install
cp .env.example .env          # isi NEXT_PUBLIC_APP_URL=http://localhost:3000 dan DATABASE_URL
npm run db:local              # (opsional) PostgreSQL lokal via PGlite di port 5433, tanpa install Postgres
npm run db:migrate
npm run seed                  # admin demo + contoh laporan
npm run build
npm run start:local           # http://localhost:3000
```

Uji dengan MCP Inspector:

```bash
npx @modelcontextprotocol/inspector
# Transport: Streamable HTTP · URL: http://localhost:3000/api/mcp
```

## Deploy ke Hosting cPanel (DomaiNesia)

1. Buat database lewat **PostgreSQL Database Wizard** (password huruf + angka saja agar `DATABASE_URL` tidak rusak).
2. Upload kode ke `~/finance-app` (di luar `public_html`).
3. **Setup Node.js App** → Node 20+, mode Production, root `finance-app`, startup file `server.js`, env:
   `NEXT_PUBLIC_APP_URL`, `DATABASE_URL`, `NODE_ENV=production`, `SESSION_SECRET`.
4. Di Terminal (virtual env Node.js App):
   ```bash
   npm install --include=dev
   NEXT_PUBLIC_APP_URL=https://domainmu npm run build
   npm run db:migrate && npm run seed
   ```
   lalu **Restart** aplikasi dan aktifkan **AutoSSL**.

### Pelajaran dari deploy
- **Turbopack gagal di CloudLinux** (`Symlink node_modules ... points out of the filesystem root`) karena `node_modules` adalah symlink ke `~/nodevenv`. Solusi: build pakai **webpack** (`next build --webpack`, sudah jadi default script `build`).
- **Issuer OAuth harus sama persis dengan base URL** (tanpa trailing slash, RFC 8414 §3.3) — kalau tidak, MCP client modern menolak metadata.
- **Terlalu sering gagal login cPanel** bisa membuat IP diblok firewall server; ganti jaringan atau minta unblock ke support.

## Hubungkan ke Claude / ChatGPT

| Field | Nilai |
|---|---|
| Server URL | `https://qween.my.id/api/mcp` |
| Authentication | None (OAuth berjalan otomatis) |
| Client ID | kosongkan |

Cek akhir: tool publik jalan tanpa login → tool protected memunculkan tombol login → setelah login, tabel `mcp_oauth_tokens` berisi `access_token`.

## Kredit

Base app: [kodingkeliling/Finance-APP-Demo](https://github.com/kodingkeliling/Finance-APP-Demo). Dibangun saat Devcode AI Workshop x DomaiNesia oleh **Queen Qiblattul Qur'aini** ([@Qibzz](https://github.com/Qibzz)), Informatika UTY.
