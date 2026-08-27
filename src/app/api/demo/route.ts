import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { DomainError } from "@/domain/service";
import { SESSION_COOKIE_NAME, verifySessionCookie } from "@/domain/demo-session";
import { DemoSessionStoreError, withDemoSession } from "@/domain/session-store";
import { FixedWindowRateLimiter } from "@/domain/rate-limit";

export const dynamic = "force-dynamic";
const limiter = new FixedWindowRateLimiter(90, 60_000, 500);

function getSessionId(request: NextRequest) {
  return verifySessionCookie(request.cookies.get(SESSION_COOKIE_NAME)?.value);
}

function rateLimited(request: NextRequest, sessionId: string) {
  void request;
  return limiter.isLimited(sessionId);
}

export async function GET(request: NextRequest) {
  const sessionId = getSessionId(request);
  if (!sessionId) return NextResponse.json({ ok: false, error: "Initialize a private demo session first" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const state = await withDemoSession(sessionId, (session) => session.service.getState());
    return NextResponse.json({ ok: true, state }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof DemoSessionStoreError && error.code === "not_found") return NextResponse.json({ ok: false, error: error.message }, { status: 401, headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({ ok: false, error: "The operation could not be completed safely" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: NextRequest) {
  const sessionId = getSessionId(request);
  if (!sessionId) return NextResponse.json({ ok: false, error: "Initialize a private demo session first" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ ok: false, error: "Cross-origin demo actions are not allowed" }, { status: 403 });
  if (rateLimited(request, sessionId)) return NextResponse.json({ ok: false, error: "Too many sensitive requests. Try again shortly." }, { status: 429 });
  try {
    const input: unknown = await request.json();
    const state = await withDemoSession(sessionId, (session) => session.service.dispatch(session.role, input));
    return NextResponse.json({ ok: true, state }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof DemoSessionStoreError && error.code === "not_found") return NextResponse.json({ ok: false, error: error.message }, { status: 401 });
    if (error instanceof DomainError) return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
    if (error instanceof ZodError) return NextResponse.json({ ok: false, error: "Invalid request", issues: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) }, { status: 400 });
    return NextResponse.json({ ok: false, error: "The operation could not be completed safely" }, { status: 500 });
  }
}

function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === request.headers.get("host"); }
  catch { return false; }
}
