import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { and, eq, gt } from "drizzle-orm";
import { db, mcpOAuthTokens } from "@/db";

/**
 * MCP auth helpers: base URL resolver, OAuth token generator,
 * Bearer token resolver, PKCE verifier, dan session cookie (dipakai
 * halaman consent /oauth/authorize untuk mengetahui user yang login).
 */

export const DEFAULT_CLIENT_ID = "mcp-default-client";
export const CODE_TTL_MS = 10 * 60 * 1000; // 10 menit
export const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 hari
export const REFRESH_GRACE_MS = 30 * 24 * 60 * 60 * 1000; // refresh token masih boleh dipakai 30 hari setelah access token expired

export const SESSION_COOKIE = "finance_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 hari

/* -------------------------------------------------------------------------- */
/*                                   Base URL                                 */
/* -------------------------------------------------------------------------- */

/**
 * Base URL SELALU dari env NEXT_PUBLIC_APP_URL (dibaca saat runtime, bukan
 * di-inline saat build), fallback ke header request (x-forwarded-*).
 */
export function getBaseUrl(req?: Request): string {
  const envKey = "NEXT_PUBLIC_APP_URL";
  const fromEnv = process.env[envKey];
  if (fromEnv && fromEnv.trim()) return fromEnv.trim().replace(/\/+$/, "");

  if (req) {
    const h = req.headers;
    const proto =
      h.get("x-forwarded-proto")?.split(",")[0].trim() ||
      new URL(req.url).protocol.replace(":", "");
    const host =
      h.get("x-forwarded-host")?.split(",")[0].trim() ||
      h.get("host") ||
      new URL(req.url).host;
    return `${proto}://${host}`.replace(/\/+$/, "");
  }
  return "";
}

export function getOAuthMetadata(baseUrl: string) {
  return {
    issuer: baseUrl,
    authorization_endpoint: `${baseUrl}/oauth/authorize`,
    token_endpoint: `${baseUrl}/api/oauth/token`,
    registration_endpoint: `${baseUrl}/api/oauth/register`,
    response_types_supported: ["code"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["client_secret_post", "none"],
    grant_types_supported: ["authorization_code", "refresh_token"],
  };
}

export function getProtectedResourceMetadata(baseUrl: string) {
  return {
    resource: baseUrl,
    authorization_servers: [baseUrl],
    resource_name: "Finance Reporting MCP",
  };
}

/* -------------------------------------------------------------------------- */
/*                                Token generator                             */
/* -------------------------------------------------------------------------- */

export function generateAuthCode() {
  return {
    code: randomBytes(24).toString("hex"),
    expiresAt: new Date(Date.now() + CODE_TTL_MS),
  };
}

export function generateTokenPair() {
  return {
    accessToken: randomBytes(32).toString("hex"),
    refreshToken: randomBytes(32).toString("hex"),
    expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
    expiresIn: Math.floor(TOKEN_TTL_MS / 1000),
  };
}

/** PKCE S256: BASE64URL(SHA256(code_verifier)) === code_challenge */
export function verifyPkceS256(codeVerifier: string, codeChallenge: string) {
  const computed = createHash("sha256").update(codeVerifier).digest("base64url");
  const a = Buffer.from(computed);
  const b = Buffer.from(codeChallenge);
  return a.length === b.length && timingSafeEqual(a, b);
}

/* -------------------------------------------------------------------------- */
/*                                 Auth resolver                              */
/* -------------------------------------------------------------------------- */

export function getBearerToken(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

/** Ambil Bearer token → cari access token yang belum expired → userId | null */
export async function resolveUserId(req: Request): Promise<string | null> {
  const token = getBearerToken(req);
  if (!token) return null;

  const row = await db.query.mcpOAuthTokens.findFirst({
    columns: { userId: true },
    where: and(
      eq(mcpOAuthTokens.accessToken, token),
      gt(mcpOAuthTokens.expiresAt, new Date()),
    ),
  });
  return row?.userId ?? null;
}

/* -------------------------------------------------------------------------- */
/*                         Session cookie (login web app)                     */
/* -------------------------------------------------------------------------- */

function getSessionSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 16) return secret;
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) throw new Error("AUTH_SECRET / DATABASE_URL is not set");
  // Fallback: turunan dari DATABASE_URL (rahasia server, tidak pernah dikirim ke client)
  return createHash("sha256").update(`finance-reporting-session|${dbUrl}`).digest("hex");
}

function sign(payload: string) {
  return createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
}

export function createSessionValue(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionValue(value: string | undefined | null): string | null {
  if (!value) return null;
  const [payload, signature] = value.split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: string;
      exp?: number;
    };
    if (!data.uid || !data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data.uid;
  } catch {
    return null;
  }
}

export function isSecureRequest(req: Request) {
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0].trim() ||
    new URL(req.url).protocol.replace(":", "");
  return proto === "https";
}

/** Cek redirect_uri aman (absolute URL, bukan javascript:/data:) */
export function isValidRedirectUri(uri: string | null | undefined): uri is string {
  if (!uri) return false;
  try {
    const u = new URL(uri);
    return !["javascript:", "data:", "vbscript:", "file:"].includes(u.protocol);
  } catch {
    return false;
  }
}

export const AUTHORIZE_PARAM_KEYS = [
  "response_type",
  "client_id",
  "redirect_uri",
  "code_challenge",
  "code_challenge_method",
  "state",
  "scope",
  "resource",
] as const;

export type AuthorizeParams = Partial<Record<(typeof AUTHORIZE_PARAM_KEYS)[number], string>>;

export function pickAuthorizeParams(get: (key: string) => string | null | undefined): AuthorizeParams {
  const out: AuthorizeParams = {};
  for (const key of AUTHORIZE_PARAM_KEYS) {
    const v = get(key);
    if (typeof v === "string" && v.length > 0) out[key] = v;
  }
  return out;
}

/** Validasi parameter authorize. Return pesan error atau null jika valid. */
export function validateAuthorizeParams(p: AuthorizeParams): string | null {
  if (p.response_type !== "code") return "response_type harus 'code'";
  if (!isValidRedirectUri(p.redirect_uri)) return "redirect_uri tidak valid";
  if (!p.code_challenge) return "code_challenge (PKCE) wajib diisi";
  if ((p.code_challenge_method ?? "S256") !== "S256") return "code_challenge_method harus S256";
  return null;
}

export function buildAuthorizeQuery(p: AuthorizeParams) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v) qs.set(k, v);
  return qs.toString();
}

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Mcp-Protocol-Version, Mcp-Session-Id, Accept",
  "Access-Control-Max-Age": "86400",
};
