import { createFileRoute } from "@tanstack/react-router";
import { getSql } from "@/lib/db";
import { verifyTelegramInitData } from "@/lib/telegram/init-data.server";

const ALLOWED_ORIGINS = new Set([
  "https://chertovka.vercel.app",
  "https://chertovka-git-feature-neon-telegram-sync-api-cherta-team.vercel.app",
  "https://localhost",
  "http://localhost",
  "capacitor://localhost",
]);

const MAX_BODY_BYTES = 256 * 1024;

function corsHeaders(request: Request): Headers {
  const headers = new Headers({
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
  });
  const origin = request.headers.get("origin");
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

function jsonResponse(
  request: Request,
  body: Record<string, unknown>,
  status = 200,
): Response {
  const headers = corsHeaders(request);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(body), { status, headers });
}

function getTelegramUser(request: Request): { id: string } | null {
  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("tma ")) return null;
  return verifyTelegramInitData(authorization.slice(4).trim());
}

async function handleGet(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return jsonResponse(request, { error: "Origin not allowed" }, 403);
  }

  const user = getTelegramUser(request);
  if (!user) return jsonResponse(request, { error: "Unauthorized" }, 401);

  try {
    const sql = await getSql();
    const rows = await sql.query<{ data: unknown; updated_at: string }>(
      "SELECT data, updated_at FROM user_app_data WHERE telegram_user_id = $1 LIMIT 1",
      [user.id],
    );
    return jsonResponse(request, {
      data: rows[0]?.data ?? {},
      exists: Boolean(rows[0]),
      updatedAt: rows[0]?.updated_at ?? null,
    });
  } catch (error) {
    console.error("[api/sync] GET failed:", error);
    return jsonResponse(request, { error: "Sync unavailable" }, 500);
  }
}

async function handlePut(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return jsonResponse(request, { error: "Origin not allowed" }, 403);
  }

  const user = getTelegramUser(request);
  if (!user) return jsonResponse(request, { error: "Unauthorized" }, 401);

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse(request, { error: "Payload too large" }, 413);
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse(request, { error: "Invalid request body" }, 400);
  }
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return jsonResponse(request, { error: "Payload too large" }, 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse(request, { error: "Invalid JSON" }, 400);
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    !("data" in body) ||
    !body.data ||
    typeof body.data !== "object" ||
    Array.isArray(body.data)
  ) {
    return jsonResponse(request, { error: "Expected a data object" }, 400);
  }

  try {
    const sql = await getSql();
    const rows = await sql.query<{ updated_at: string }>(
      `INSERT INTO user_app_data (telegram_user_id, data, updated_at)
       VALUES ($1, $2::jsonb, now())
       ON CONFLICT (telegram_user_id)
       DO UPDATE SET data = EXCLUDED.data, updated_at = now()
       RETURNING updated_at`,
      [user.id, JSON.stringify(body.data)],
    );
    return jsonResponse(request, {
      ok: true,
      updatedAt: rows[0]?.updated_at ?? null,
    });
  } catch (error) {
    console.error("[api/sync] PUT failed:", error);
    return jsonResponse(request, { error: "Sync unavailable" }, 500);
  }
}

export const Route = createFileRoute("/api/sync")({
  server: {
    handlers: {
      OPTIONS: ({ request }) =>
        new Response(null, { status: 204, headers: corsHeaders(request) }),
      GET: ({ request }) => handleGet(request),
      PUT: ({ request }) => handlePut(request),
    },
  },
});
