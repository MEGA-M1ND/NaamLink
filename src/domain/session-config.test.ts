import { describe, expect, it } from "vitest";
import { loadDemoSessionConfig } from "./session-config";

describe("demo session configuration", () => {
  it("provides bounded single-instance demo defaults", () => {
    expect(loadDemoSessionConfig({})).toEqual({
      maxActive: 250,
      idleTtlMs: 1_800_000,
      absoluteTtlMs: 14_400_000,
      cleanupIntervalMs: 60_000,
      creationLimit: 60,
      creationWindowMs: 60_000,
      creationBucketLimit: 1_000
    });
  });

  it("rejects invalid security configuration instead of silently weakening it", () => {
    expect(() => loadDemoSessionConfig({ NAAMLINK_SESSION_MAX_ACTIVE: "0" })).toThrow(/between 1/);
    expect(() => loadDemoSessionConfig({ NAAMLINK_SESSION_IDLE_TTL_SECONDS: "forever" })).toThrow(/positive integer/);
    expect(() => loadDemoSessionConfig({ NAAMLINK_SESSION_MAX_ACTIVE: "999999" })).toThrow(/between 1/);
    expect(() => loadDemoSessionConfig({ NAAMLINK_SESSION_IDLE_TTL_SECONDS: "120", NAAMLINK_SESSION_ABSOLUTE_TTL_SECONDS: "60" })).toThrow(/cannot exceed/);
  });
});
