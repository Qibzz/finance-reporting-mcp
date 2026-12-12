import { and, eq, isNotNull } from "drizzle-orm";
import { db, mcpOAuthTokens } from "@/db";
import {
  CORS_HEADERS,
  DEFAULT_CLIENT_ID,
  REFRESH_GRACE_MS,
  generateTokenPair,
  verifyPkceS256,
} from "@/lib/mcp-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store", Pragma: "no-cache" };

function oauthError(error: string, description: string, status = 400) {
  return Response.json(
    { error, error_description: description },
    { status, headers: { ...CORS_HEADERS, ...NO_STORE } },
  );
}

async function readParams(req: Request): Promise<Record<string, string>> {
  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(body).filter(([, v]) => typeof v === "string") as [string, string][],
    );
  }
  // Default OAuth: application/x-www-form-urlencoded
  const text = await req.text();
  return Object.fromEntries(new URLSearchParams(text));
}

function tokenResponse(accessToken: string, refreshToken: string, expiresIn: number) {
  return Response.json(
    {
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: expiresIn,
      refresh_token: refreshToken,
      scope: "finance:read finance:write",
    },
    { headers: { ...CORS_HEADERS, ...NO_STORE } },
  );
}

export async function POST(req: Request) {
  let params: Record<string, string>;
  try {
    params = await readParams(req);
  } catch {
    return oauthError("invalid_request", "Body tidak valid");
  }

  const grantType = params.grant_type;

  try {
    /* ------------------------- authorization_code ------------------------- */
    if (grantType === "authorization_code") {
      const { code, code_verifier, redirect_uri, client_id } = params;
      if (!code || !code_verifier) {
        return oauthError("invalid_request", "code dan code_verifier wajib diisi");
      }

      const row = await db.query.mcpOAuthTokens.findFirst({
        where: eq(mcpOAuthTokens.code, code),
      });
      if (!row) return oauthError("invalid_grant", "Authorization code tidak valid atau sudah dipakai");
      if (!row.expiresAt || row.expiresAt.getTime() < Date.now()) {
        await db.delete(mcpOAuthTokens).where(eq(mcpOAuthTokens.id, row.id));
        return oauthError("invalid_grant", "Authorization code sudah kedaluwarsa");
      }
      if (client_id && row.clientId && client_id !== row.clientId) {
        return oauthError("invalid_grant", "client_id tidak cocok");
      }
      if (!redirect_uri || redirect_uri !== row.redirectUri) {
        return oauthError("invalid_grant", "redirect_uri tidak cocok dengan saat authorize");
      }
      if (!row.codeChallenge || row.codeChallengeMethod !== "S256") {
        return oauthError("invalid_grant", "PKCE S256 wajib");
      }
      if (!verifyPkceS256(code_verifier, row.codeChallenge)) {
        return oauthError("invalid_grant", "PKCE code_verifier tidak valid");
      }

      const pair = generateTokenPair();
      // Atomic: hanya berhasil jika code belum dipakai request lain
      const updated = await db
        .update(mcpOAuthTokens)
        .set({
          code: null,
          accessToken: pair.accessToken,
          refreshToken: pair.refreshToken,
          expiresAt: pair.expiresAt,
        })
        .where(and(eq(mcpOAuthTokens.id, row.id), eq(mcpOAuthTokens.code, code)))
        .returning({ id: mcpOAuthTokens.id });
      if (updated.length === 0) {
        return oauthError("invalid_grant", "Authorization code sudah dipakai");
      }

      return tokenResponse(pair.accessToken, pair.refreshToken, pair.expiresIn);
    }

    /* ---------------------------- refresh_token --------------------------- */
    if (grantType === "refresh_token") {
      const { refresh_token, client_id } = params;
      if (!refresh_token) return oauthError("invalid_request", "refresh_token wajib diisi");

      const row = await db.query.mcpOAuthTokens.findFirst({
        where: and(eq(mcpOAuthTokens.refreshToken, refresh_token), isNotNull(mcpOAuthTokens.accessToken)),
      });
      if (!row) return oauthError("invalid_grant", "Refresh token tidak valid");
      if (client_id && row.clientId && client_id !== row.clientId) {
        return oauthError("invalid_grant", "client_id tidak cocok");
      }
      if (!row.expiresAt || row.expiresAt.getTime() + REFRESH_GRACE_MS < Date.now()) {
        await db.delete(mcpOAuthTokens).where(eq(mcpOAuthTokens.id, row.id));
        return oauthError("invalid_grant", "Refresh token sudah kedaluwarsa, silakan login ulang");
      }

      // Rotate access token & refresh token
      const pair = generateTokenPair();
      const updated = await db
        .update(mcpOAuthTokens)
        .set({
          accessToken: pair.accessToken,
          refreshToken: pair.refreshToken,
          expiresAt: pair.expiresAt,
        })
        .where(and(eq(mcpOAuthTokens.id, row.id), eq(mcpOAuthTokens.refreshToken, refresh_token)))
        .returning({ id: mcpOAuthTokens.id });
      if (updated.length === 0) return oauthError("invalid_grant", "Refresh token sudah dipakai");

      return tokenResponse(pair.accessToken, pair.refreshToken, pair.expiresIn);
    }

    return oauthError(
      "unsupported_grant_type",
      `grant_type harus authorization_code atau refresh_token (default client: ${DEFAULT_CLIENT_ID})`,
    );
  } catch (error) {
    console.error("[OAuth] token error:", error);
    return oauthError("server_error", "Terjadi kesalahan server", 500);
  }
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
