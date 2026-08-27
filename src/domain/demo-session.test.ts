import { describe, expect, it } from "vitest";
import { createSessionCookieValue, holderBindingFor, verifySessionCookie } from "./demo-session";

describe("signed demo sessions", () => {
  it("accepts an intact cookie and rejects tampering", () => {
    const cookie = createSessionCookieValue();
    const sessionId = verifySessionCookie(cookie);
    expect(sessionId).toBeTruthy();
    expect(verifySessionCookie(`${cookie.slice(0, -1)}x`)).toBeUndefined();
  });

  it("derives stable, session-specific holder bindings", () => {
    const first = "33333333-3333-4333-8333-333333333333";
    const second = "44444444-4444-4444-8444-444444444444";
    expect(holderBindingFor(first)).toBe(holderBindingFor(first));
    expect(holderBindingFor(first)).not.toBe(holderBindingFor(second));
  });
});
