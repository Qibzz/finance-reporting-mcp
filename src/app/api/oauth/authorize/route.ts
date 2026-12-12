import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db, mcpOAuthTokens, users } from "@/db";
import {
  DEFAULT_CLIENT_ID,
  SESSION_COOKIE,
  buildAuthorizeQuery,
  generateAuthCode,
  getBaseUrl,
  pickAuthorizeParams,
  validateAuthorizeParams,
  verifySessionValue,
} from "@/lib/mcp-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Dipanggil oleh form di halaman consent /oauth/authorize.
 * Approve → simpan code + PKCE challenge → redirect ke redirect_uri?code=...&state=...
 * Deny    → redirect ke redirect_uri?error=access_denied&state=...
 */
export async function POST(req: Request) {
  const baseUrl = getBaseUrl(req);
  const contentType = req.headers.get("content-type") ?? "";
  const wantsJson = contentType.includes("application/json");

  let get: (k: string) => string | null;
  if (wantsJson) {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    get = (k) => (typeof body[k] === "string" ? (body[k] as string) : null);
  } else {
    const form = await req.formData();
    get = (k) => {
      const v = form.get(k);
      return typeof v === "string" ? v : null;
    };
  }

  const params = pickAuthorizeParams(get);
  const decision = get("decision") ?? "approve";

  const respond = (url: string) =>
    wantsJson ? Response.json({ redirect_to: url }) : Response.redirect(url, 303);

  const invalid = validateAuthorizeParams(params);
  if (invalid) {
    return Response.json({ error: "invalid_request", error_description: invalid }, { status: 400 });
  }

  // Pastikan user login (session cookie dari /api/auth/login)
  const cookieStore = await cookies();
  const userId = verifySessionValue(cookieStore.get(SESSION_COOKIE)?.value);
  const consentPath = `/oauth/authorize?${buildAuthorizeQuery(params)}`;
  if (!userId) {
    return respond(`${baseUrl}/login?callbackUrl=${encodeURIComponent(consentPath)}`);
  }

  const user = await db.query.users.findFirst({ columns: { id: true }, where: eq(users.id, userId) });
  if (!user) {
    return respond(`${baseUrl}/login?callbackUrl=${encodeURIComponent(consentPath)}`);
  }

  const redirect = new URL(params.redirect_uri!);

  if (decision !== "approve") {
    redirect.searchParams.set("error", "access_denied");
    redirect.searchParams.set("error_description", "User menolak akses");
    if (params.state) redirect.searchParams.set("state", params.state);
    return respond(redirect.toString());
  }

  const { code, expiresAt } = generateAuthCode();
  await db.insert(mcpOAuthTokens).values({
    userId: user.id,
    code,
    codeChallenge: params.code_challenge!,
    codeChallengeMethod: params.code_challenge_method ?? "S256",
    clientId: params.client_id || DEFAULT_CLIENT_ID,
    redirectUri: params.redirect_uri!,
    expiresAt,
  });

  redirect.searchParams.set("code", code);
  if (params.state) redirect.searchParams.set("state", params.state);
  return respond(redirect.toString());
}
