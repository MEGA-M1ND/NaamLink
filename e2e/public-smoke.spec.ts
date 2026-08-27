import { expect, request, test, type APIRequestContext } from "@playwright/test";

async function setRole(api: APIRequestContext, role: "citizen" | "officer" | "verifier") {
  const response = await api.post("/api/session", { data: { role } });
  expect(response.ok(), await response.text()).toBe(true);
  return response;
}

async function action(api: APIRequestContext, input: Record<string, unknown>) {
  const response = await api.post("/api/demo", { data: input });
  const body = await response.json();
  expect(response.ok(), JSON.stringify(body)).toBe(true);
  return body.state;
}

test("public-link-style golden journey enforces replay, audience, and revocation", async ({ baseURL }, testInfo) => {
  test.setTimeout(60_000);
  const api = await request.newContext({ baseURL });
  const sessionResponse = await setRole(api, "citizen");
  const setCookie = sessionResponse.headers()["set-cookie"];
  expect(setCookie).toContain("HttpOnly");
  expect(setCookie.toLowerCase()).toContain("samesite=strict");
  if (testInfo.project.name.includes("production")) {
    expect(setCookie).toContain("__Host-naamlink_demo_session=");
    expect(setCookie).toContain("Secure");
    expect(sessionResponse.headers()["strict-transport-security"]).toContain("max-age=31536000");
    expect(sessionResponse.headers()["content-security-policy"]).not.toContain("unsafe-eval");
  }
  await action(api, { action: "setDeclaration", accepted: true });
  let state = await action(api, { action: "submitApplication" });
  await setRole(api, "officer");
  for (const relationship of state.relationships.filter((item: { selected: boolean }) => item.selected)) {
    state = await action(api, {
      action: "reviewRelationship",
      relationshipId: relationship.id,
      decision: "approved",
      reason: relationship.documentId === "degree"
        ? "Matching synthetic university registry evidence chain reviewed; similarity alone was not used."
        : "Simulated source-attested record and evidence hash reviewed."
    });
  }
  state = await action(api, { action: "issueCredential" });
  expect(state.credential.status).toBe("active");
  await setRole(api, "verifier");
  state = await action(api, { action: "runSecurityScenario", scenario: "missingEvidence" });
  expect(state.verification.checks.find((check: { label: string }) => check.label === "Mandatory university evidence present").passed).toBe(false);
  state = await action(api, { action: "runSecurityScenario", scenario: "excessiveRequest" });
  expect(state.verification.checks.find((check: { label: string }) => check.label === "Purpose-limited request schema").passed).toBe(false);
  await action(api, { action: "createRequest", trusted: true });
  await setRole(api, "citizen");
  await action(api, { action: "decideConsent", decision: "approved" });
  await setRole(api, "verifier");
  const simultaneous = await Promise.all([
    api.post("/api/demo", { data: { action: "verifyPresentation" } }),
    api.post("/api/demo", { data: { action: "verifyPresentation" } })
  ]);
  const simultaneousStates = await Promise.all(simultaneous.map(async (response) => {
    const body = await response.json();
    expect(response.ok(), JSON.stringify(body)).toBe(true);
    return body.state;
  }));
  expect(simultaneousStates.filter((item) => item.verification.accepted)).toHaveLength(1);
  state = simultaneousStates.find((item) => !item.verification.accepted);
  expect(state.verification.checks.find((check: { label: string }) => check.label === "Proof not previously used").passed).toBe(false);
  state = await action(api, { action: "runSecurityScenario", scenario: "wrongAudience" });
  expect(state.verification.checks.find((check: { label: string }) => check.label === "Intended audience matches").passed).toBe(false);
  await setRole(api, "officer");
  await action(api, { action: "setCredentialStatus", status: "revoked", reason: "Public smoke test revocation enforcement." });
  await setRole(api, "verifier");
  state = await action(api, { action: "runSecurityScenario", scenario: "valid" });
  expect(state.verification.checks.find((check: { label: string }) => check.label === "Credential active").passed).toBe(false);
  await api.dispose();
});

test("API fails safely without a session, on cross-origin changes, and on invalid actions", async ({ baseURL }) => {
  const api = await request.newContext({ baseURL });
  expect((await api.get("/api/demo")).status()).toBe(401);
  expect((await api.post("/api/session", {
    headers: { Origin: "https://attacker.invalid" },
    data: { role: "citizen" }
  })).status()).toBe(403);
  await setRole(api, "citizen");
  const excessive = await api.post("/api/demo", { data: { action: "createRequest", trusted: true, purpose: "unrelated_marketing", requestedFields: ["complete_name_history"] } });
  expect(excessive.status()).toBe(400);
  const invalid = await api.post("/api/demo", { data: { action: "notAnAction" } });
  expect(invalid.status()).toBe(400);
  expect(await invalid.json()).toMatchObject({ ok: false, error: "Invalid request" });
  await api.dispose();
});
