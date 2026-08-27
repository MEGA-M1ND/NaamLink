# NaamLink architecture

## System view

1. **Simulated source records** provide synthetic, source-attested labels, deterministic hashes, and document-specific name representations. No source-authority signature is verified in this build.
2. A **demo issuer role** reviews provenance and makes one explicit decision per relationship.
3. A **demo citizen session** mediates proof requests and consent. It is not a hardware wallet.
4. A **simulated verifier profile** requests one exact claim for one declared purpose.
5. **Local trust/status state** supplies issuer keys and credential status, never a searchable citizen-name directory.

Credentials flow issuer service → citizen session. Requests flow verifier → citizen session. After consent, the issuer service creates a fresh minimum-disclosure transaction proof for the verifier. This prototype therefore does not claim citizen-controlled holder signing or offline verification independent of the issuer service.

## Domain boundaries

| Boundary | Responsibility | Prototype substitution |
|---|---|---|
| Identity evidence | Source records, provenance, hashes | Simulated source-attested synthetic records; no source signature |
| Name analysis | Unicode, spacing, case, punctuation, token and initial rules | Explainable TypeScript engine |
| Applications | Citizen scope and declaration | Resettable service state |
| Issuer review | Per-relationship decision and reason | Demo officer role |
| Credential issuance | Claims, Ed25519 signature, expiry | Compact JOSE JWT |
| Consent | Identity, purpose, fields, retention, one terminal decision | Signed HTTP-only isolated demo session; mock authentication |
| Transaction proof | Minimum data and context bindings | Issuer-service-signed five-minute JOSE JWT; not SD-JWT |
| Verification | Signature, audience, nonce, replay, status, dispute, relationship, transaction context, holder, consent | Local trust/status state |
| Audit | Redacted, hash-linked security events | SHA-256 chain; not an external ledger |

## Trust boundaries and storage

- Simulated source → issuer: labelled attestations, deterministic hashes, and a registry evidence chain for the ambiguous degree record.
- Issuer → citizen session: approved relationships and credential signature.
- Citizen session → issuer → verifier: consent triggers a fresh issuer-service-signed proof for one relationship and transaction.
- Registry: issuer public keys and status references only.

Each visitor has isolated server-side state selected by a signed session cookie. On Vercel, a project-scoped Upstash Redis resource persists the synthetic state, consumed nonce registry, role, idle/absolute expiry, LRU position, and hashed client-IP creation throttle across function instances. A distributed per-session lock serializes operations and prevents simultaneous redemption of one nonce; eviction skips locked sessions. Operational lifecycle events contain only event type, reason, count, and timestamp. The alternate in-memory backend is retained only for one long-lived Node/Docker instance and is not safe for horizontal scaling.

Credential status is aggregate in this build. Suspending one disputed relationship without affecting unrelated relationships requires relationship-level status or separately issued credentials and remains production work.

Deliberately absent: real PII, full Aadhaar numbers, source private keys, tokens in logs, a searchable alias index, and stable cross-verifier identifiers.

## Production integration points

DigiLocker/API Setu source retrieval; issuer case management and officer segregation of duties; W3C VC, SD-JWT VC and OpenID4VC conformance; passkeys or hardware proof-of-possession; HSM/KMS signing and rotation; independent verifier governance; privacy-preserving status; encrypted storage, monitoring, recovery, and fraud operations.
