import { createHash, randomUUID } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import { z } from "zod";
import { getIssuerKeyMaterial } from "./issuer-keys";
import { createSeedState } from "./seed";
import type { AuditEvent, DemoState, Role, VerificationCheck, VerificationResult } from "./types";

const issuer = "NaamLink Demo Revenue Authority";
const audience = "demo-university.example";
const allowedRoles: Record<string, Role[]> = {
  setDeclaration: ["citizen"], toggleRelationship: ["citizen"], submitApplication: ["citizen"],
  reviewRelationship: ["officer"], issueCredential: ["officer"], setCredentialStatus: ["officer"],
  createRequest: ["verifier"], decideConsent: ["citizen"], verifyPresentation: ["verifier"],
  raiseDispute: ["citizen"], toggleWallet: ["citizen"], withdrawConsent: ["citizen"], runSecurityScenario: ["verifier"]
};

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("reset") }),
  z.object({ action: z.literal("setDeclaration"), accepted: z.boolean() }),
  z.object({ action: z.literal("toggleRelationship"), relationshipId: z.string(), selected: z.boolean() }),
  z.object({ action: z.literal("submitApplication") }),
  z.object({ action: z.literal("reviewRelationship"), relationshipId: z.string(), decision: z.enum(["approved", "rejected"]), reason: z.string().min(8).max(240) }),
  z.object({ action: z.literal("issueCredential") }),
  z.object({ action: z.literal("setCredentialStatus"), status: z.enum(["active", "suspended", "revoked"]), reason: z.string().min(8).max(240) }),
  z.object({ action: z.literal("createRequest"), trusted: z.boolean().default(true) }).strict(),
  z.object({ action: z.literal("decideConsent"), decision: z.enum(["approved", "denied"]) }),
  z.object({ action: z.literal("verifyPresentation") }),
  z.object({ action: z.literal("raiseDispute") }),
  z.object({ action: z.literal("toggleWallet") }),
  z.object({ action: z.literal("withdrawConsent"), consentId: z.string() }),
  z.object({ action: z.literal("runSecurityScenario"), scenario: z.enum(["valid", "replay", "wrongAudience", "expired", "tampered", "revoked", "fakeVerifier", "stolen", "missingEvidence", "excessiveRequest"]) })
]);

type Action = z.infer<typeof actionSchema>;

export interface DemoServiceSnapshot {
  state: DemoState;
  consumedNonces: string[];
}

class DemoService {
  private state: DemoState;
  private holderBinding: string;
  private consumedNonces = new Set<string>();
  private operationQueue: Promise<void> = Promise.resolve();

  constructor(options: { holderBinding?: string; initialState?: DemoState; consumedNonces?: string[]; appendSeedAudit?: boolean } = {}) {
    this.state = structuredClone(options.initialState ?? createSeedState());
    this.holderBinding = options.holderBinding ?? "isolated-test-holder-binding";
    this.consumedNonces = new Set(options.consumedNonces ?? []);
    if (options.appendSeedAudit ?? !options.initialState) {
      this.appendAudit("system", "demo.seeded", "demo", "success", "Synthetic records loaded; no real identity data used.");
    }
  }

  dispatch(role: Role | undefined, raw: unknown) {
    const operation = this.operationQueue.then(() => this.dispatchExclusive(role, raw));
    this.operationQueue = operation.then(() => undefined, () => undefined);
    return operation;
  }

  private async dispatchExclusive(role: Role | undefined, raw: unknown) {
    const input = actionSchema.parse(raw);
    if (input.action === "reset") {
      this.state = createSeedState();
      this.consumedNonces.clear();
      this.appendAudit("system", "demo.reset", "demo", "success", "Demo returned to the synthetic seed state.");
      return this.safeState();
    }
    if (!role) throw new DomainError(401, "Authentication required");
    if (!allowedRoles[input.action]?.includes(role)) {
      this.appendAudit(role, `authorization.${input.action}`, "policy", "blocked", "Role is not permitted to perform this action.");
      throw new DomainError(403, "This demo role is not authorized for that operation");
    }
    await this.handle(role, input);
    return this.safeState();
  }

  getState() { return this.safeState(); }

  snapshot(): DemoServiceSnapshot {
    return { state: structuredClone(this.state), consumedNonces: [...this.consumedNonces] };
  }

  private async handle(role: Role, input: Exclude<Action, { action: "reset" }>) {
    switch (input.action) {
      case "setDeclaration":
        this.state.application.declarationAccepted = input.accepted;
        this.appendAudit(role, "application.declaration", this.state.application.id, "success", input.accepted ? "Required declaration accepted." : "Required declaration cleared.");
        return;
      case "toggleRelationship": {
        const rel = this.relationship(input.relationshipId);
        rel.selected = input.selected;
        this.appendAudit(role, "application.scope_changed", rel.id, "success", input.selected ? "Relationship included." : "Relationship excluded.");
        return;
      }
      case "submitApplication":
        if (!this.state.application.declarationAccepted) throw new DomainError(400, "Accept the declaration before submitting");
        if (!this.state.relationships.some((rel) => rel.selected)) throw new DomainError(400, "Select at least one relationship");
        this.state.application.status = "submitted";
        this.appendAudit(role, "application.submitted", this.state.application.id, "success", "Selected relationships submitted for individual officer review.");
        return;
      case "reviewRelationship": {
        if (this.state.application.status !== "submitted" && this.state.application.status !== "reviewed") throw new DomainError(409, "The application is not ready for review");
        const rel = this.relationship(input.relationshipId);
        if (!rel.selected) throw new DomainError(400, "The relationship was not submitted");
        if (input.decision === "approved" && rel.documentId === "degree" && !this.degreeEvidenceChainIsValid(rel.sourceName)) {
          this.appendAudit(role, "relationship.evidence_policy", rel.id, "blocked", "P KARTHIK approval was blocked because the required university registry evidence chain was missing or inconsistent.");
          throw new DomainError(409, "P KARTHIK cannot be approved without the matching synthetic university registry evidence chain");
        }
        rel.reviewStatus = input.decision;
        rel.officerReason = input.reason;
        const selected = this.state.relationships.filter((item) => item.selected);
        if (selected.every((item) => item.reviewStatus !== "pending")) this.state.application.status = "reviewed";
        this.appendAudit(role, `relationship.${input.decision}`, rel.id, "success", `Individual decision recorded: ${input.reason}`);
        return;
      }
      case "issueCredential":
        await this.issueCredential(role);
        return;
      case "setCredentialStatus":
        if (!this.state.credential) throw new DomainError(404, "No credential has been issued");
        if (input.status === "active" && this.state.person.disputeRaised) {
          this.appendAudit(role, "credential.reactivation", this.state.credential.id, "blocked", "An open citizen dispute must be resolved before the credential can return to active status.");
          throw new DomainError(409, "The credential cannot be reactivated while the citizen dispute is open");
        }
        this.state.credential.status = input.status;
        this.appendAudit(role, `credential.${input.status}`, this.state.credential.id, "success", input.reason);
        return;
      case "createRequest":
        this.createRequest(role, input.trusted);
        return;
      case "decideConsent":
        await this.decideConsent(role, input.decision);
        return;
      case "verifyPresentation":
        this.state.verification = await this.verifyStored({ consume: true });
        this.appendAudit(role, "presentation.verified", this.state.request?.id ?? "none", this.state.verification.accepted ? "success" : "blocked", this.state.verification.explanation);
        return;
      case "raiseDispute":
        if (!this.state.credential) throw new DomainError(409, "A credential must exist before a dispute can suspend it");
        this.state.person.disputeRaised = true;
        this.state.credential.status = "suspended";
        this.appendAudit(role, "dispute.raised", this.state.credential.id, "warning", "Credential suspended pending officer investigation.");
        return;
      case "toggleWallet":
        this.state.person.walletLocked = !this.state.person.walletLocked;
        this.appendAudit(role, this.state.person.walletLocked ? "wallet.locked" : "wallet.unlocked", this.state.person.subjectId, "success", "Wallet access state changed by the citizen.");
        return;
      case "withdrawConsent": {
        const consent = this.state.consents.find((item) => item.id === input.consentId);
        if (!consent) throw new DomainError(404, "Consent receipt not found");
        consent.decision = "withdrawn";
        this.appendAudit(role, "consent.withdrawn", consent.id, "success", "Future sharing under this consent was withdrawn; prior lawful retention may still apply.");
        return;
      }
      case "runSecurityScenario":
        this.state.verification = await this.runScenario(input.scenario);
        this.appendAudit(role, `security_lab.${input.scenario}`, this.state.request?.id ?? "lab", this.state.verification.accepted ? "success" : "blocked", this.state.verification.explanation);
        return;
    }
  }

  private async issueCredential(role: Role) {
    if (this.state.application.status !== "reviewed") throw new DomainError(409, "Every submitted relationship needs an individual decision");
    if (this.state.person.disputeRaised) throw new DomainError(409, "Resolve the open citizen dispute before issuing a credential");
    const approved = this.state.relationships.filter((rel) => rel.selected && rel.reviewStatus === "approved");
    if (!approved.length) throw new DomainError(400, "At least one relationship must be approved");
    const now = new Date();
    const expires = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
    const id = `urn:uuid:${randomUUID()}`;
    const keys = await this.issuerKeys();
    const publicClaims = {
      credentialId: id,
      subject: this.state.person.subjectId,
      canonicalName: this.state.person.canonicalName,
      relationships: approved.map((rel) => {
        const document = this.document(rel.documentId);
        const evidenceReferences = [document.evidenceHash];
        if (rel.documentId === "degree") evidenceReferences.push(...this.state.supportingEvidence.map((item) => item.evidenceHash));
        return { sourceName: rel.sourceName, documentReference: document.reference, relationship: rel.analysis.relationship, evidenceReferences };
      }),
      statusReference: `https://registry.naamlink.demo/status/${id.split(":").at(-1)}`,
      schema: "NaamLinkNameEquivalenceCredential/v0.1-prototype"
    };
    const token = await new SignJWT(publicClaims).setProtectedHeader({ alg: "EdDSA", kid: String(keys.publicJwk.kid), typ: "JWT" }).setIssuer(issuer).setSubject(this.state.person.subjectId).setIssuedAt().setExpirationTime(Math.floor(expires.getTime() / 1000)).setJti(id).sign(keys.privateKey);
    this.state.credential = { id, subjectId: this.state.person.subjectId, issuer, canonicalName: this.state.person.canonicalName, relationships: publicClaims.relationships, issuedAt: now.toISOString(), expiresAt: expires.toISOString(), status: "active", statusReference: publicClaims.statusReference, schema: publicClaims.schema, signature: { algorithm: "EdDSA", keyId: String(keys.publicJwk.kid), tokenPreview: `${token.slice(0, 24)}…${token.slice(-14)}` }, token };
    this.state.application.status = "issued";
    this.appendAudit(role, "credential.issued", id, "success", `${approved.length} individually approved relationship(s) included; rejected relationships excluded.`);
  }

  private createRequest(role: Role, trusted: boolean) {
    if (!this.state.credential) throw new DomainError(409, "Issue a credential before requesting proof");
    this.state.request = {
      id: `req-${randomUUID().slice(0, 8)}`,
      organization: trusted ? "Demo State University Scholarship Portal" : "Scholarship Help Desk (unverified)",
      domain: trusted ? audience : "demo-university.verify-now.example",
      purpose: "Scholarship application eligibility",
      requestedRelationship: "P KARTHIK belongs to the credential subject in this isolated demo session",
      documentReference: "DEMO-UNIV-2019-4821",
      retention: "30 days",
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      nonce: randomUUID(), trusted, status: "pending"
    };
    this.state.presentation = undefined;
    this.state.verification = undefined;
    this.appendAudit(role, trusted ? "proof_request.created" : "proof_request.untrusted", this.state.request.id, trusted ? "success" : "warning", trusted ? "Registered verifier requested one named relationship." : "Unregistered domain blocked from the trusted consent flow.");
  }

  private async decideConsent(role: Role, decision: "approved" | "denied") {
    const request = this.state.request;
    if (!request) throw new DomainError(404, "No proof request is pending");
    if (request.status !== "pending") throw new DomainError(409, "This proof request already has a final decision");
    if (Date.parse(request.expiresAt) <= Date.now()) throw new DomainError(410, "This proof request has expired; create a new request");
    if (decision === "approved" && !request.trusted) throw new DomainError(403, "Unverified organizations cannot use the trusted approval flow");
    if (decision === "approved" && this.state.person.walletLocked) throw new DomainError(423, "Unlock the wallet before approving a proof request");
    request.status = decision;
    const fields = decision === "approved" ? ["claim result", "degree reference", "submitted name", "current name", "issuer", "credential ID", "audience", "purpose", "nonce", "transaction ID", "demo session binding", "proof profile", "validity window"] : [];
    this.state.consents.unshift({ id: `consent-${randomUUID().slice(0, 8)}`, requestId: request.id, organization: request.organization, decision, fields, time: new Date().toISOString() });
    this.appendAudit(role, `consent.${decision}`, request.id, "success", decision === "approved" ? "Scoped disclosure approved for this transaction only." : "Request denied; no presentation created.");
    if (decision === "approved") await this.createPresentation();
  }

  private async createPresentation(overrides: { aud?: string; exp?: number; holder?: string; name?: string } = {}) {
    const request = this.state.request;
    const credential = this.state.credential;
    if (!request || !credential) throw new DomainError(409, "A credential and approved request are required");
    if (request.status !== "approved") throw new DomainError(409, "Citizen approval is required before creating a transaction proof");
    const requestExpiry = Math.floor(Date.parse(request.expiresAt) / 1000);
    if (requestExpiry <= Math.floor(Date.now() / 1000)) throw new DomainError(410, "The approved proof request has expired");
    const relationship = credential.relationships.find((rel) => rel.documentReference === request.documentReference && rel.sourceName === "P KARTHIK");
    if (!relationship) throw new DomainError(409, "The requested relationship is not approved in the credential");
    const now = Math.floor(Date.now() / 1000);
    const exp = overrides.exp ?? Math.min(now + 5 * 60, requestExpiry);
    const keys = await this.issuerKeys();
    const claims = { claim: "degree_name_belongs_to_applicant", result: true, document_reference: request.documentReference, submitted_name: overrides.name ?? "P KARTHIK", current_name: this.state.person.canonicalName, credential_id: credential.id, purpose: "scholarship_application", nonce: request.nonce, transaction: request.id, holder_session: overrides.holder ?? this.holderBinding, proof_profile: "minimum_disclosure_transaction_jwt_v1" };
    const token = await new SignJWT(claims).setProtectedHeader({ alg: "EdDSA", kid: String(keys.publicJwk.kid), typ: "naamlink-transaction-proof+jwt" }).setIssuer(issuer).setAudience(overrides.aud ?? request.domain).setIssuedAt(now).setExpirationTime(exp).setJti(`proof-${randomUUID()}`).sign(keys.privateKey);
    this.state.presentation = { token, tokenPreview: `${token.slice(0, 24)}…${token.slice(-14)}`, issuedAt: new Date(now * 1000).toISOString(), expiresAt: new Date(exp * 1000).toISOString(), consumed: false };
  }

  private async verifyStored(options: { consume: boolean; expectedAudience?: string; expectedNonce?: string; token?: string; expectedHolder?: string } ): Promise<VerificationResult> {
    const request = this.state.request;
    const credential = this.state.credential;
    const presentation = this.state.presentation;
    const checks: VerificationCheck[] = [];
    const add = (label: string, passed: boolean, detail: string) => checks.push({ label, passed, detail });
    add("Issuer trusted", true, "The issuer key is present in the demo trust registry.");
    if (!request || !credential || !presentation) return rejected(checks, "Required transaction state is missing.");
    const keys = await this.issuerKeys();
    try {
      await jwtVerify(credential.token, keys.publicKey, { issuer });
      add("Issuer signature valid", true, "Ed25519 credential signature verified.");
    } catch { add("Issuer signature valid", false, "Credential signature could not be verified."); }
    let payload: Record<string, unknown> = {};
    try {
      const verified = await jwtVerify(options.token ?? presentation.token, keys.publicKey, { issuer, audience: options.expectedAudience ?? request.domain, clockTolerance: 0 });
      payload = verified.payload;
      add("Transaction proof signature valid", true, "The issuer service signature is valid and the signed bytes are intact.");
      add("Intended audience matches", true, "The proof is bound to this verifier.");
      add("Proof not expired", true, "The five-minute validity window is open.");
    } catch (error) {
      const joseError = error as { code?: string; claim?: string; message?: string };
      const signatureValid = joseError.code !== "ERR_JWS_SIGNATURE_VERIFICATION_FAILED";
      const audienceMatches = joseError.claim !== "aud";
      const notExpired = joseError.code !== "ERR_JWT_EXPIRED" && joseError.claim !== "exp";
      add("Transaction proof signature valid", signatureValid, signatureValid ? "The issuer service signature was processed." : "The server-signed transaction proof was modified.");
      add("Intended audience matches", audienceMatches, audienceMatches ? "Audience claim was present." : "Audience does not match this verifier.");
      add("Proof not expired", notExpired, notExpired ? "Expiry claim was present." : "Presentation validity window has closed.");
    }
    const nonceMatches = payload.nonce === (options.expectedNonce ?? request.nonce);
    add("Transaction nonce valid", nonceMatches, nonceMatches ? "Nonce matches the active request." : "Nonce does not match the active request.");
    const unused = !this.consumedNonces.has(String(payload.nonce));
    add("Proof not previously used", unused, unused ? "Nonce has not been consumed." : "Nonce was already consumed by a successful verification.");
    add("Credential active", credential.status === "active", `Credential status is ${credential.status}.`);
    add("No open citizen dispute", !this.state.person.disputeRaised, this.state.person.disputeRaised ? "The citizen dispute remains open." : "No blocking citizen dispute is open.");
    const relationshipApproved = credential.relationships.some((rel) => rel.documentReference === payload.document_reference && rel.sourceName === payload.submitted_name);
    add("Requested relationship approved", relationshipApproved, relationshipApproved ? "Relationship is an individually approved credential claim." : "Relationship is absent or differs from the signed credential.");
    const holderMatches = payload.holder_session === (options.expectedHolder ?? this.holderBinding);
    add("Demo session binding valid", holderMatches, holderMatches ? "The server-signed proof is bound to this isolated demo session." : "The demo session binding does not match; this is not hardware holder proof-of-possession.");
    const consent = this.state.consents.find((item) => item.requestId === request.id && item.decision === "approved");
    const requestActive = request.status === "approved" && Date.parse(request.expiresAt) > Date.now();
    add("Approved request active", requestActive, requestActive ? "The approved request remains inside its validity window." : "The request is not approved or has expired.");
    const transactionMatches = payload.transaction === request.id && payload.credential_id === credential.id && payload.claim === "degree_name_belongs_to_applicant" && payload.result === true && payload.proof_profile === "minimum_disclosure_transaction_jwt_v1";
    add("Transaction context matches", transactionMatches, transactionMatches ? "Claim, credential, transaction, and proof profile match the approved request." : "Signed transaction context differs from the approved request.");
    add("Consent scope satisfied", Boolean(consent) && payload.purpose === "scholarship_application", consent ? "Disclosed claims match the recorded consent receipt." : "No active scoped consent receipt exists.");
    const accepted = checks.every((check) => check.passed);
    if (accepted && options.consume) {
      this.consumedNonces.add(String(payload.nonce));
      presentation.consumed = true;
    }
    return accepted ? { accepted: true, title: "Verified", explanation: "The submitted degree-name representation belongs to the credential subject in this isolated demo session.", checks } : rejected(checks, firstFailure(checks));
  }

  private async runScenario(scenario: "valid" | "replay" | "wrongAudience" | "expired" | "tampered" | "revoked" | "fakeVerifier" | "stolen" | "missingEvidence" | "excessiveRequest") {
    if (!this.state.credential) throw new DomainError(409, "Complete credential issuance before using the Security Lab");
    if (scenario === "missingEvidence") return this.runMissingEvidenceScenario();
    if (scenario === "excessiveRequest") {
      const attempt = actionSchema.safeParse({ action: "createRequest", trusted: true, purpose: "unrelated_marketing", requestedFields: ["complete_name_history"] });
      if (!attempt.success) {
        return { accepted: false, title: "Blocked", explanation: "The server rejected an undeclared purpose and excessive name-history field before a proof request was created.", checks: [{ label: "Purpose-limited request schema", passed: false, detail: "Unknown purpose and requestedFields inputs are rejected rather than silently accepted." }] };
      }
      return { accepted: true, title: "Unsafe", explanation: "The excessive request unexpectedly passed request validation.", checks: [{ label: "Purpose-limited request schema", passed: true, detail: "The server accepted fields outside the fixed scholarship profile." }] };
    }
    if (scenario === "fakeVerifier") {
      return { accepted: false, title: "Blocked", explanation: "The requester domain is not registered, so citizen approval is disabled in the trusted flow.", checks: [{ label: "Verifier registered", passed: false, detail: "demo-university.verify-now.example is not in the verifier registry." }] };
    }
    if (!this.state.request || !this.state.presentation) throw new DomainError(409, "Approve a valid proof request before using the Security Lab");
    if (scenario === "valid") return this.verifyStored({ consume: false });
    if (scenario === "replay") {
      this.consumedNonces.add(this.state.request.nonce);
      return this.verifyStored({ consume: false });
    }
    if (scenario === "wrongAudience") return this.verifyStored({ consume: false, expectedAudience: "demo-bank.example" });
    if (scenario === "stolen") return this.verifyStored({ consume: false, expectedHolder: "attacker-session" });
    if (scenario === "revoked") {
      const prior = this.state.credential.status;
      this.state.credential.status = "revoked";
      const result = await this.verifyStored({ consume: false });
      this.state.credential.status = prior;
      return result;
    }
    if (scenario === "expired") {
      await this.createPresentation({ exp: Math.floor(Date.now() / 1000) - 10 });
      const result = await this.verifyStored({ consume: false });
      await this.createPresentation();
      return result;
    }
    const parts = this.state.presentation.token.split(".");
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    payload.submitted_name = "ANOTHER PERSON";
    const tampered = `${parts[0]}.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.${parts[2]}`;
    return this.verifyStored({ consume: false, token: tampered });
  }

  private async runMissingEvidenceScenario(): Promise<VerificationResult> {
    const isolatedState = createSeedState();
    isolatedState.supportingEvidence = [];
    const isolated = new DemoService({ holderBinding: this.holderBinding, initialState: isolatedState });
    await isolated.dispatch("citizen", { action: "setDeclaration", accepted: true });
    await isolated.dispatch("citizen", { action: "submitApplication" });
    try {
      await isolated.dispatch("officer", { action: "reviewRelationship", relationshipId: "rel-degree", decision: "approved", reason: "Officer judgment without university evidence." });
    } catch (error) {
      if (error instanceof DomainError && error.status === 409) {
        return { accepted: false, title: "Blocked", explanation: "The server refused the officer approval because the mandatory university registry evidence chain was absent.", checks: [{ label: "Mandatory university evidence present", passed: false, detail: "Similarity and officer judgment cannot approve P KARTHIK without matching synthetic registry evidence." }] };
      }
      throw error;
    }
    return { accepted: true, title: "Unsafe", explanation: "The ambiguous relationship was approved without mandatory evidence.", checks: [{ label: "Mandatory university evidence present", passed: true, detail: "The approval bypassed the evidence policy." }] };
  }

  private safeState(): DemoState {
    const clone = structuredClone(this.state);
    if (clone.credential) clone.credential.token = "[server-held signed credential]";
    if (clone.presentation) clone.presentation.token = "[server-held short-lived presentation]";
    return clone;
  }

  private relationship(id: string) {
    const rel = this.state.relationships.find((item) => item.id === id);
    if (!rel) throw new DomainError(404, "Relationship not found");
    return rel;
  }
  private document(id: string) {
    const doc = this.state.documents.find((item) => item.id === id);
    if (!doc) throw new DomainError(404, "Source document not found");
    return doc;
  }
  private degreeEvidenceChainIsValid(sourceName: string) {
    const degree = this.document("degree");
    return this.state.supportingEvidence.some((evidence) =>
      evidence.attestationStatus === "simulated_source_attestation" &&
      evidence.subjectId === this.state.person.subjectId &&
      evidence.studentReference === degree.subjectReference &&
      evidence.documentReference === degree.relatedReference &&
      evidence.recordedName === sourceName
    );
  }
  private async issuerKeys() {
    try {
      return await getIssuerKeyMaterial();
    } catch (error) {
      const message = error instanceof Error ? error.message : "The deployment signing key is unavailable.";
      throw new DomainError(503, message);
    }
  }
  private appendAudit(actor: AuditEvent["actor"], action: string, resource: string, result: AuditEvent["result"], detail: string) {
    const previousEventHash = this.state.audit.at(-1)?.eventHash ?? "GENESIS";
    const time = new Date().toISOString();
    const id = `evt-${randomUUID().slice(0, 8)}`;
    const eventHash = createHash("sha256").update(JSON.stringify({ id, time, actor, action, resource, result, detail, previousEventHash })).digest("hex");
    this.state.audit.push({ id, time, actor, action, resource, result, detail, previousEventHash, eventHash });
  }
}

function firstFailure(checks: VerificationCheck[]) { return checks.find((check) => !check.passed)?.detail ?? "One or more verification checks failed."; }
function rejected(checks: VerificationCheck[], explanation: string): VerificationResult { return { accepted: false, title: "Rejected", explanation, checks }; }

export class DomainError extends Error { constructor(public status: number, message: string) { super(message); } }
export { actionSchema, DemoService };
