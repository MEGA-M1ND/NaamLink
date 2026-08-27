import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

afterEach(() => vi.unstubAllEnvs());

describe("production readiness health", () => {
  it("fails closed when runtime secrets are absent", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NAAMLINK_ISSUER_PRIVATE_JWK", "");
    vi.stubEnv("NAAMLINK_SESSION_SECRET", "");
    const response = await GET();
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ status: "degraded", multiInstanceSafe: false });
  });

  it("fails closed when runtime secrets are present but unusable", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NAAMLINK_ISSUER_PRIVATE_JWK", "not-json");
    vi.stubEnv("NAAMLINK_SESSION_SECRET", "too-short");
    const response = await GET();
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ status: "degraded", configurationValidation: "invalid-or-missing" });
  });
});
