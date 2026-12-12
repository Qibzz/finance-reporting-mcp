import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createMcpServer, PLATFORM_NAME, PROTECTED_TOOLS } from "@/lib/mcp-logic";
import { getBaseUrl, getBearerToken, getOAuthMetadata, resolveUserId } from "@/lib/mcp-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const STREAM_HEADERS: Record<string, string> = {
  "X-Accel-Buffering": "no",
  "Cache-Control": "no-cache, no-transform",
};

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Accept, Mcp-Protocol-Version, Mcp-Session-Id, Last-Event-ID",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id, Mcp-Protocol-Version, Link",
};

type JsonRpcMessage = { jsonrpc?: string; id?: string | number | null; method?: string; params?: { name?: string } };

function withHeaders(res: Response, extra: Record<string, string>) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries({ ...CORS, ...STREAM_HEADERS, ...extra })) headers.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

function resourceMetadataUrl(baseUrl: string) {
  return `${baseUrl}/.well-known/oauth-protected-resource`;
}

/** Lazy Auth: 401 + WWW-Authenticate agar ChatGPT/Claude memulai OAuth Discovery otomatis. */
function unauthorized(baseUrl: string, id: JsonRpcMessage["id"], hadToken: boolean) {
  const meta = getOAuthMetadata(baseUrl);
  const www =
    `Bearer realm="${PLATFORM_NAME}", resource_metadata="${resourceMetadataUrl(baseUrl)}"` +
    (hadToken ? `, error="invalid_token", error_description="Token tidak valid atau sudah kedaluwarsa"` : "");
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: id ?? null,
      error: {
        code: -32001,
        message: "Authentication required: silakan login ke Finance Reporting untuk memakai tool ini.",
        data: {
          login_url: `${baseUrl}/login`,
          resource_metadata: resourceMetadataUrl(baseUrl),
          oauth_metadata: {
            issuer: meta.issuer,
            authorization_endpoint: meta.authorization_endpoint,
            token_endpoint: meta.token_endpoint,
          },
        },
      },
    }),
    {
      status: 401,
      headers: {
        ...CORS,
        ...STREAM_HEADERS,
        "Content-Type": "application/json",
        "WWW-Authenticate": www,
      },
    },
  );
}

/** Stateless: server + transport baru per request, tanpa session di memori. */
async function handleWithSdk(req: Request, userId: string | null, baseUrl: string, parsedBody?: unknown) {
  const server = createMcpServer({ userId, baseUrl });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(req, parsedBody === undefined ? undefined : { parsedBody });
}

/** Kirim komentar SSE awal supaya header (termasuk Link) langsung ter-flush ke client/proxy. */
function primeSseStream(res: Response): Response {
  if (!res.body || !(res.headers.get("content-type") ?? "").includes("text/event-stream")) return res;
  const reader = res.body.getReader();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(": connected\n\n"));
    },
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
  return new Response(stream, { status: res.status, statusText: res.statusText, headers: res.headers });
}

export async function GET(req: Request) {
  const baseUrl = getBaseUrl(req);
  const accept = req.headers.get("accept") ?? "";
  const link = `<${resourceMetadataUrl(baseUrl)}>; rel="oauth-protected-resource"`;

  // Browser / health check
  if (!accept.includes("text/event-stream")) {
    return new Response(`${PLATFORM_NAME} MCP Server (Stateless) is active.`, {
      status: 200,
      headers: { ...CORS, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache", Link: link },
    });
  }

  // Handshake Streamable HTTP dari AI Host
  try {
    const res = await handleWithSdk(req, null, baseUrl);
    return withHeaders(primeSseStream(res), { Link: link });
  } catch (error) {
    console.error("[MCP] GET error:", error);
    return Response.json({ error: "MCP handshake failed" }, { status: 500, headers: CORS });
  }
}

export async function POST(req: Request) {
  const baseUrl = getBaseUrl(req);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: invalid JSON" } },
      { status: 400, headers: { ...CORS, ...STREAM_HEADERS } },
    );
  }

  const messages = (Array.isArray(body) ? body : [body]) as JsonRpcMessage[];
  const protectedCall = messages.find(
    (m) => m?.method === "tools/call" && typeof m.params?.name === "string" && PROTECTED_TOOLS.includes(m.params.name),
  );

  try {
    const hadToken = Boolean(getBearerToken(req));
    const userId = hadToken ? await resolveUserId(req) : null;

    // Lazy Auth: hanya tool yang dilindungi yang memicu login
    if (protectedCall && !userId) {
      return unauthorized(baseUrl, protectedCall.id, hadToken);
    }

    const res = await handleWithSdk(req, userId, baseUrl, body);
    return withHeaders(res, {});
  } catch (error) {
    console.error("[MCP] POST error:", error);
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32603, message: "Internal server error" } },
      { status: 500, headers: { ...CORS, ...STREAM_HEADERS } },
    );
  }
}

// Stateless: tidak ada session untuk dihapus
export async function DELETE() {
  return Response.json(
    { jsonrpc: "2.0", id: null, error: { code: -32000, message: "Method not allowed (stateless server)" } },
    { status: 405, headers: { ...CORS, Allow: "GET, POST, OPTIONS" } },
  );
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
