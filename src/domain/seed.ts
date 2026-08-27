import { createHash } from "node:crypto";
import { analyzeName } from "./name-analysis";
import type { DemoState, SourceDocument, SupportingEvidence } from "./types";

const canonicalName = "Prasanna Karthik Vivekanandan";
const retrievedAt = "2026-08-26T10:30:00.000Z";

const sourceRows = [
  ["aadhaar", "Aadhaar", "UIDAI — synthetic source", "XXXX-XXXX-4821", "PRASANNA KARTHIK V"],
  ["pan", "PAN", "Income Tax Department — synthetic source", "DEMOP4821K", "V PRASANNA KARTHIK"],
  ["passport", "Passport", "Passport Seva — synthetic source", "Z0004821", "PRASANNA KARTHIK VIVEKANANDAN"],
  ["degree", "University degree", "Demo State University", "DEMO-UNIV-2019-4821", "P KARTHIK"],
  ["employer", "Employer record", "Demo Technology Services", "EMP-4821", "KARTHIK V"]
] as const;

export function createSeedState(): DemoState {
  const documents: SourceDocument[] = sourceRows.map(([id, type, authority, reference, name]) => ({
    id,
    type,
    authority,
    reference,
    name,
    attestationStatus: "simulated_source_attestation",
    retrieved: retrievedAt,
    evidenceHash: evidenceHash(`${id}|${reference}|${name}`),
    ...(id === "degree" ? { subjectReference: "STUDENT-DEMO-4821", relatedReference: "DEMO-UNIV-2019-4821" } : {})
  }));
  const supportingEvidence: SupportingEvidence[] = [{
    id: "evidence-university-registry-4821",
    type: "Synthetic university registry record",
    authority: "Demo State University Registry",
    subjectId: "did:naamlink:demo:7f3a9c2e",
    studentReference: "STUDENT-DEMO-4821",
    documentReference: "DEMO-UNIV-2019-4821",
    recordedName: "P KARTHIK",
    attestationStatus: "simulated_source_attestation",
    evidenceHash: evidenceHash("registry|STUDENT-DEMO-4821|DEMO-UNIV-2019-4821|P KARTHIK|did:naamlink:demo:7f3a9c2e"),
    retrievedAt
  }];
  const expandedEvidence = ["PRASANNA KARTHIK VIVEKANANDAN"];
  return {
    person: { subjectId: "did:naamlink:demo:7f3a9c2e", canonicalName, walletLocked: false, disputeRaised: false },
    documents,
    supportingEvidence,
    application: { id: "app-demo-4821", status: "draft", declarationAccepted: false },
    relationships: documents.map((document) => ({
      id: `rel-${document.id}`,
      documentId: document.id,
      sourceName: document.name,
      canonicalName,
      analysis: analyzeName(document.name, canonicalName, { expandedEvidence }),
      selected: true,
      reviewStatus: "pending"
    })),
    consents: [],
    audit: []
  };
}

function evidenceHash(value: string) {
  return `sha256:${createHash("sha256").update(value).digest("hex")}`;
}
