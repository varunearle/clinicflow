import { NextResponse, type NextRequest } from "next/server";
import { submitAppointment } from "@/lib/appointments/submit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getEnv } from "@/lib/env";

const MAX_BODY_BYTES = 8 * 1024;
const RATE_LIMIT = { limit: 5, windowSeconds: 600 };

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Same-origin check (CSRF defence for this cookie-less public endpoint, and anti-abuse). */
function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const allowed = new Set([request.nextUrl.origin, new URL(getEnv().NEXT_PUBLIC_SITE_URL).origin]);
  return allowed.has(origin);
}

export async function POST(request: NextRequest) {
  try {
    if (!isSameOrigin(request)) return json({ ok: false, error: "Forbidden." }, 403);
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
      return json({ ok: false, error: "Unsupported content type." }, 415);
    }
    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (declaredLength > MAX_BODY_BYTES) return json({ ok: false, error: "Request too large." }, 413);

    const allowed = await checkRateLimit("appointment", getClientIp(request.headers), RATE_LIMIT.limit, RATE_LIMIT.windowSeconds);
    if (!allowed) {
      return json({ ok: false, error: "Too many requests. Please wait a few minutes or call the clinic directly." }, 429);
    }

    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return json({ ok: false, error: "Request too large." }, 413);
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ ok: false, error: "Invalid request." }, 400);
    }

    const result = await submitAppointment(body);
    if (!result.ok) {
      return json({ ok: false, error: result.error, fieldErrors: result.fieldErrors }, result.status);
    }
    return json({ ok: true, duplicate: result.duplicate }, result.duplicate ? 200 : 201);
  } catch (error) {
    console.error("[appointments] unexpected error", error instanceof Error ? error.name : "unknown");
    return json({ ok: false, error: "Something went wrong. Please try again or contact the clinic directly." }, 500);
  }
}
