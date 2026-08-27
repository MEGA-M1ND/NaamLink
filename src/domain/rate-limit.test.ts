import { describe, expect, it } from "vitest";
import { FixedWindowRateLimiter } from "./rate-limit";

describe("bounded fixed-window rate limiter", () => {
  it("limits requests and prunes expired unique buckets", () => {
    const limiter = new FixedWindowRateLimiter(2, 1_000, 2);
    expect(limiter.isLimited("session-a", 0)).toBe(false);
    expect(limiter.isLimited("session-a", 1)).toBe(false);
    expect(limiter.isLimited("session-a", 2)).toBe(true);
    expect(limiter.isLimited("session-b", 3)).toBe(false);
    expect(limiter.isLimited("session-c", 4)).toBe(true);
    expect(limiter.activeBucketCount(4)).toBe(2);
    expect(limiter.isLimited("session-c", 1_001)).toBe(false);
    expect(limiter.activeBucketCount(1_001)).toBe(2);
    expect(limiter.activeBucketCount(2_002)).toBe(0);
  });
});
