import { CORS_HEADERS, getBaseUrl, getOAuthMetadata } from "@/lib/mcp-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Optional catch-all: melayani /.well-known/oauth-authorization-server
// dan varian path-suffixed (RFC 8414) yang dicoba sebagian MCP client.
export async function GET(req: Request) {
  return Response.json(getOAuthMetadata(getBaseUrl(req)), {
    headers: { ...CORS_HEADERS, "Cache-Control": "no-store" },
  });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
