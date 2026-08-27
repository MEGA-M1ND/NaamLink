import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { sessionCreationKey } from "./route";

describe("session creation IP key", () => {
  it("uses the first valid proxy client address", () => {
    const request = new NextRequest("http://localhost/api/session", { headers: { "x-forwarded-for": "192.0.2.20, 10.0.0.1" } });
    expect(sessionCreationKey(request)).toBe("192.0.2.20");
  });

  it("collapses invalid or absent addresses into one bounded fallback bucket", () => {
    const request = new NextRequest("http://localhost/api/session", { headers: { "x-forwarded-for": "attacker-controlled-value" } });
    expect(sessionCreationKey(request)).toBe("unknown");
  });
});
