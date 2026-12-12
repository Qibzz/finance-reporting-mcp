import { CORS_HEADERS, getBaseUrl, getProtectedResourceMetadata } from "@/lib/mcp-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Optional catch-all: melayani /.well-known/oauth-protected-resource
// dan varian RFC 9728 /.well-known/oauth-protected-resource/api/mcp
export async function GET(req: Request) {
  return Response.json(getProtectedResourceMetadata(getBaseUrl(req)), {
    headers: { ...CORS_HEADERS, "Cache-Control": "no-store" },
  });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
