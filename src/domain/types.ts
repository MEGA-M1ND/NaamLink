export type Role = "citizen" | "officer" | "verifier";
export type CredentialStatus = "active" | "suspended" | "revoked" | "expired";
export type ReviewStatus = "pending" | "approved" | "rejected";

export interface SourceDocument {
  id: string;
  type: string;
  authority: string;
  reference: string;
  name: string;
  attestationStatus: "simulated_source_attestation";
  retrieved: string;
  evidenceHash: string;
  subjectReference?: string;
  relatedReference?: string;
}

export interface SupportingEvidence {
  id: string;
  type: string;
  authority: string;
  subjectId: string;
  studentReference: string;
  documentReference: string;
  recordedName: string;
  attestationStatus: "simulated_source_attestation";
  evidenceHash: string;
  retrievedAt: string;
}

export interface NameAnalysis {
  relationship: string;
  confidenceBand: "supported" | "requires_review" | "unresolved";
  observations: string[];
  missingEvidence: string[];
  automaticDecisionAllowed: false;
  normalizedSource: string;
  normalizedCanonical: string;
}

export interface Relationship {
  id: string;
  documentId: string;
  sourceName: string;
  canonicalName: string;
  analysis: NameAnalysis;
  selected: boolean;
  reviewStatus: ReviewStatus;
  officerReason?: string;
}

export interface AuditEvent {
  id: string;
  time: string;
  actor: Role | "system";
  action: string;
  resource: string;
  result: "success" | "blocked" | "warning";
  detail: string;
  previousEventHash: string;
  eventHash: string;
}

export interface IssuedCredential {
  id: string;
  subjectId: string;
  issuer: string;
  canonicalName: string;
  relationships: Array<{ sourceName: string; documentReference: string; relationship: string; evidenceReferences: string[] }>;
  issuedAt: string;
  expiresAt: string;
  status: CredentialStatus;
  statusReference: string;
  schema: string;
  signature: { algorithm: "EdDSA"; keyId: string; tokenPreview: string };
  token: string;
}

export interface VerificationRequest {
  id: string;
  organization: string;
  domain: string;
  purpose: string;
  requestedRelationship: string;
  documentReference: string;
  retention: string;
  expiresAt: string;
  nonce: string;
  trusted: boolean;
  status: "pending" | "approved" | "denied";
}

export interface ConsentRecord {
  id: string;
  requestId: string;
  organization: string;
  decision: "approved" | "denied" | "withdrawn";
  fields: string[];
  time: string;
}

export interface VerificationCheck { label: string; passed: boolean; detail: string }

export interface VerificationResult {
  accepted: boolean;
  title: string;
  explanation: string;
  checks: VerificationCheck[];
}

export interface DemoState {
  person: { subjectId: string; canonicalName: string; walletLocked: boolean; disputeRaised: boolean };
  documents: SourceDocument[];
  supportingEvidence: SupportingEvidence[];
  application: { id: string; status: "draft" | "submitted" | "reviewed" | "issued"; declarationAccepted: boolean };
  relationships: Relationship[];
  credential?: IssuedCredential;
  request?: VerificationRequest;
  consents: ConsentRecord[];
  presentation?: { token: string; tokenPreview: string; issuedAt: string; expiresAt: string; consumed: boolean };
  verification?: VerificationResult;
  audit: AuditEvent[];
}
