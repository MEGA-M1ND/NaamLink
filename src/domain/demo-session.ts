import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { Role } from "./types";
import { DEMO_SESSION_CONFIG } from "./session-config";

export const SESSION_COOKIE_NAME = process.env.NODE_ENV === "production" ? "__Host-naamlink_demo_session" : "naamlink_demo_session";
export const SESSION_MAX_AGE_SECONDS = Math.floor(DEMO_SESSION_CONFIG.absoluteTtlMs / 1_000);

const globalForSecret = globalThis as unknown as { naamLinkDevelopmentSessionSecret?: Buffer };

export function sessionSecretConfigured() {
  return Boolean(process.env.NAAMLINK_SESSION_SECRET);
}

export function sessionSecretReady() {
  if (!sessionSecretConfigured()) return false;
  try {
    sessionSecret();
    return true;
  } catch {
    return false;
  }
}

export function createSessionCookieValue() {
  const id = randomUUID();
  return `${id}.${sign(id)}`;
}

export function verifySessionCookie(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const [id, providedSignature, extra] = value.split(".");
  if (extra || !id || !providedSignature || !/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  const expected = Buffer.from(sign(id));
  const provided = Buffer.from(providedSignature);
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return undefined;
  return id;
}

export function holderBindingFor(sessionId: string) {
  return createHmac("sha256", sessionSecret()).update(`holder:${sessionId}`).digest("base64url");
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    priority: "high" as const
  };
}

export function isRole(value: unknown): value is Role {
  return value === "citizen" || value === "officer" || value === "verifier";
}

function sign(id: string) {
  return createHmac("sha256", sessionSecret()).update(`session:${id}`).digest("base64url");
}

function sessionSecret() {
  const configured = process.env.NAAMLINK_SESSION_SECRET;
  if (configured) {
    const decoded = Buffer.from(configured, "base64url");
    if (decoded.length < 32) throw new Error("NAAMLINK_SESSION_SECRET must contain at least 32 random bytes encoded as base64url.");
    return decoded;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("NaamLink demo sessions are unavailable because NAAMLINK_SESSION_SECRET is not configured.");
  }
  globalForSecret.naamLinkDevelopmentSessionSecret ??= randomBytes(32);
  return globalForSecret.naamLinkDevelopmentSessionSecret;
}
