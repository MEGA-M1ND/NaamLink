import { NextRequest, NextResponse } from "next/server";
import { isIP } from "node:net";
import { z } from "zod";
import { createSessionCookieValue, SESSION_COOKIE_NAME, sessionCookieOptions, verifySessionCookie } from "@/domain/demo-session";
import { DemoSessionStoreError, initializeDemoSession } from "@/domain/session-store";

const schema = z.object({ role: z.enum(["citizen", "officer", "verifier"]) });

export async function POST(request: NextRequest) {
  try {
    if (!sameOrigin(request)) return NextResponse.json({ ok: false, error: "Cross-origin demo session changes are not allowed" }, { status: 403 });
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ ok: false, error: "Unknown demo role" }, { status: 400 });
    const existingValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const existingId = verifySessionCookie(existingValue);
    const newCookieValue = createSessionCookieValue();
    const newSessionId = verifySessionCookie(newCookieValue);
    if (!newSessionId) throw new Error("Could not establish an isolated demo session");
    const initialized = await initializeDemoSession(existingId, newSessionId, parsed.data.role, sessionCreationKey(request));
    const cookieValue = initialized.created ? newCookieValue : existingValue!;
    const response = NextResponse.json({ ok: true, role: parsed.data.role, session: "isolated" }, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(SESSION_COOKIE_NAME, cookieValue, sessionCookieOptions());
    return response;
  } catch (error) {
    if (error instanceof DemoSessionStoreError) {
      const status = error.code === "rate_limited" ? 429 : 503;
      return NextResponse.json({ ok: false, error: error.message }, { status, headers: { "Cache-Control": "no-store" } });
    }
    const message = error instanceof Error ? error.message : "The private demo session could not be initialized";
    return NextResponse.json({ ok: false, error: message }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export function sessionCreationKey(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const candidate = forwarded || request.headers.get("x-real-ip")?.trim();
  return candidate && isIP(candidate) ? candidate : "unknown";
}

function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === request.headers.get("host"); }
  catch { return false; }
}
