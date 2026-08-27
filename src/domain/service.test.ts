import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DemoService, DomainError } from "./service";
import { createSeedState } from "./seed";
import { getIssuerKeyMaterial } from "./issuer-keys";
import type { Role } from "./types";

let service: DemoService;
beforeEach(() => { service = new DemoService(); });
afterEach(() => vi.useRealTimers());

async function expectDenied(role: Role | undefined, action: Record<string, unknown>) {
  await expect(service.dispatch(role, action)).rejects.toMatchObject({ status: role ? 403 : 401 });
}

async function issueCredential(options: { rejectEmployer?: boolean } = {}) {
  await service.dispatch("citizen", { action: "setDeclaration", accepted: true });
  await service.dispatch("citizen", { action: "submitApplication" });
  const relations = service.getState().relationships.filter((rel) => rel.selected);
  for (const rel of relations) {
    await service.dispatch("officer", { action: "reviewRelationship", relationshipId: rel.id, decision: options.rejectEmployer && rel.documentId === "employer" ? "rejected" : "approved", reason: "Reviewed simulated source attestation and supporting evidence." });
  }
  return service.dispatch("officer", { action: "issueCredential" });
}

async function approvedPresentation() {
  await issueCredential();
  await service.dispatch("verifier", { action: "createRequest", trusted: true });
  await service.dispatch("citizen", { action: "decideConsent", decision: "approved" });
}

describe("server-side authorization", () => {
  it("denies unauthenticated sensitive operations", async () => expectDenied(undefined, { action: "submitApplication" }));
  it("prevents a citizen from reviewing", async () => expectDenied("citizen", { action: "reviewRelationship", relationshipId: "rel-degree", decision: "approved", reason: "Long enough reason" }));
  it("prevents an officer from consenting", async () => expectDenied("officer", { action: "decideConsent", decision: "approved" }));
  it("prevents a verifier from revoking", async () => expectDenied("verifier", { action: "setCredentialStatus", status: "revoked", reason: "Unauthorized verifier attempt" }));
});

describe("credential security and application behavior", () => {
  it("requires every ambiguous relationship to receive manual review", async () => {
    await service.dispatch("citizen", { action: "setDeclaration", accepted: true });
    await service.dispatch("citizen", { action: "submitApplication" });
    await expect(service.dispatch("officer", { action: "issueCredential" })).rejects.toBeInstanceOf(DomainError);
    expect(service.getState().relationships.find((rel) => rel.documentId === "degree")?.analysis.automaticDecisionAllowed).toBe(false);
  });
  it("blocks P KARTHIK approval when the university registry evidence chain is absent", async () => {
    const stateWithoutRegistry = createSeedState();
    stateWithoutRegistry.supportingEvidence = [];
    service = new DemoService({ initialState: stateWithoutRegistry });
    await service.dispatch("citizen", { action: "setDeclaration", accepted: true });
    await service.dispatch("citizen", { action: "submitApplication" });
    await expect(service.dispatch("officer", { action: "reviewRelationship", relationshipId: "rel-degree", decision: "approved", reason: "Similarity and judgment are not enough." })).rejects.toMatchObject({ status: 409 });
  });
  it("labels source provenance as simulated attestation rather than cryptographic verification", () => {
    expect(service.getState().documents.every((document) => document.attestationStatus === "simulated_source_attestation")).toBe(true);
  });
  it("excludes a rejected relationship from the credential", async () => {
    const state = await issueCredential({ rejectEmployer: true });
    expect(state.credential?.relationships.some((rel) => rel.documentReference === "EMP-4821")).toBe(false);
  });
  it("issues an EdDSA signed credential with an opaque subject", async () => {
    const state = await issueCredential();
    expect(state.credential?.signature.algorithm).toBe("EdDSA");
    expect(state.credential?.subjectId).toMatch(/^did:naamlink:demo:/);
    expect(state.credential?.token).toBe("[server-held signed credential]");
  });
  it("reuses one issuer key provider across isolated services", async () => {
    const first = await getIssuerKeyMaterial();
    const second = await getIssuerKeyMaterial();
    expect(second.publicJwk.x).toBe(first.publicJwk.x);
    expect(second.privateKey).toBe(first.privateKey);
  });
  it("suspension and revocation immediately affect verification", async () => {
    await approvedPresentation();
    await service.dispatch("officer", { action: "setCredentialStatus", status: "revoked", reason: "Revocation regression test" });
    const state = await service.dispatch("verifier", { action: "verifyPresentation" });
    expect(state.verification?.accepted).toBe(false);
    expect(state.verification?.checks.find((check) => check.label === "Credential active")?.passed).toBe(false);
  });
  it("does not allow an open dispute to be bypassed by officer reactivation", async () => {
    await approvedPresentation();
    await service.dispatch("citizen", { action: "raiseDispute" });
    await expect(service.dispatch("officer", { action: "setCredentialStatus", status: "active", reason: "Attempted restoration during open dispute." })).rejects.toMatchObject({ status: 409 });
    const state = await service.dispatch("verifier", { action: "runSecurityScenario", scenario: "valid" });
    expect(state.verification?.checks.find((check) => check.label === "No open citizen dispute")?.passed).toBe(false);
  });
  it("does not allow a dispute before a credential exists", async () => {
    await expect(service.dispatch("citizen", { action: "raiseDispute" })).rejects.toMatchObject({ status: 409 });
  });
  it("restores the seed state on reset", async () => {
    await issueCredential();
    const state = await service.dispatch(undefined, { action: "reset" });
    expect(state.credential).toBeUndefined();
    expect(state.application.status).toBe("draft");
    expect(state.documents).toHaveLength(5);
  });
});

describe("presentation security", () => {
  it("completes the golden citizen-to-verifier journey", async () => {
    await approvedPresentation();
    const state = await service.dispatch("verifier", { action: "verifyPresentation" });
    expect(state.verification?.accepted).toBe(true);
    expect(state.presentation?.consumed).toBe(true);
    expect(state.verification?.checks).toHaveLength(14);
  });
  it("rejects replay", async () => {
    await approvedPresentation();
    await service.dispatch("verifier", { action: "verifyPresentation" });
    const replay = await service.dispatch("verifier", { action: "verifyPresentation" });
    expect(replay.verification?.accepted).toBe(false);
    expect(replay.verification?.checks.find((check) => check.label === "Proof not previously used")?.passed).toBe(false);
  });
  it("accepts a nonce at most once under concurrent verification", async () => {
    await approvedPresentation();
    const results = await Promise.all([
      service.dispatch("verifier", { action: "verifyPresentation" }),
      service.dispatch("verifier", { action: "verifyPresentation" })
    ]);
    expect(results.filter((state) => state.verification?.accepted)).toHaveLength(1);
    expect(results.filter((state) => !state.verification?.accepted)).toHaveLength(1);
  });
  it.each([
    ["wrongAudience", "Intended audience matches"], ["expired", "Proof not expired"], ["tampered", "Transaction proof signature valid"],
    ["revoked", "Credential active"], ["stolen", "Demo session binding valid"]
  ] as const)("rejects %s", async (scenario, failedCheck) => {
    await approvedPresentation();
    const state = await service.dispatch("verifier", { action: "runSecurityScenario", scenario });
    expect(state.verification?.accepted).toBe(false);
    expect(state.verification?.checks.find((check) => check.label === failedCheck)?.passed).toBe(false);
  });
  it("blocks fake verifiers before citizen approval", async () => {
    await issueCredential();
    await service.dispatch("verifier", { action: "createRequest", trusted: false });
    await expect(service.dispatch("citizen", { action: "decideConsent", decision: "approved" })).rejects.toMatchObject({ status: 403 });
  });
  it("rejects excessive request fields instead of silently accepting them", async () => {
    await issueCredential();
    await expect(service.dispatch("verifier", { action: "createRequest", trusted: true, purpose: "unrelated_marketing", requestedFields: ["complete_name_history"] })).rejects.toMatchObject({ name: "ZodError" });
    expect(service.getState().request).toBeUndefined();
  });
  it("treats a consent decision as terminal", async () => {
    await issueCredential();
    await service.dispatch("verifier", { action: "createRequest", trusted: true });
    await service.dispatch("citizen", { action: "decideConsent", decision: "denied" });
    await expect(service.dispatch("citizen", { action: "decideConsent", decision: "approved" })).rejects.toMatchObject({ status: 409 });
    expect(service.getState().presentation).toBeUndefined();
  });
  it("rejects consent after the displayed request expiry", async () => {
    await issueCredential();
    await service.dispatch("verifier", { action: "createRequest", trusted: true });
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 11 * 60 * 1000);
    await expect(service.dispatch("citizen", { action: "decideConsent", decision: "approved" })).rejects.toMatchObject({ status: 410 });
    expect(service.getState().presentation).toBeUndefined();
  });
  it.each([
    ["missingEvidence", "Mandatory university evidence present"],
    ["excessiveRequest", "Purpose-limited request schema"]
  ] as const)("shows the %s server-policy rejection in the Security Lab", async (scenario, failedCheck) => {
    await issueCredential();
    const state = await service.dispatch("verifier", { action: "runSecurityScenario", scenario });
    expect(state.verification?.accepted).toBe(false);
    expect(state.verification?.checks.find((check) => check.label === failedCheck)?.passed).toBe(false);
  });
  it("produces no presentation after consent denial", async () => {
    await issueCredential();
    await service.dispatch("verifier", { action: "createRequest", trusted: true });
    const state = await service.dispatch("citizen", { action: "decideConsent", decision: "denied" });
    expect(state.presentation).toBeUndefined();
  });
});
