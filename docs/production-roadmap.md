# Production roadmap

NaamLink is a reference implementation, not an official service. Progression requires technical, legal, operational, accessibility, and governance work.

## Implemented in the hackathon prototype

- Simulated source-attested evidence and deterministic explainable name analysis
- Citizen application and relationship-level officer decisions
- Ed25519 credential and short-lived issuer-service transaction-proof signatures
- Scoped consent, purpose/retention display, nonce and audience binding
- Verification checklist, replay/tamper/status/fake-verifier demonstrations
- Wallet lock, dispute suspension, issuer status controls, and audit hashing
- Resettable guided role demo, responsive UI, tests, and documentation

## Phase 1 — authority and governance

- Secure authorized issuer participation and legal recognition
- Define jurisdiction/state-specific issuance, correction, appeal, and revocation rules
- Establish trusted verifier onboarding, purpose constraints, sanctions, and audit rights
- Complete privacy-impact, equality-impact, accessibility, and threat assessments
- Design human alternatives for people without compatible devices or evidence

## Phase 2 — standards and integrations

- Integrate authorized DigiLocker/API Setu and source-authority interfaces
- Adopt conformant W3C VC Data Model and SD-JWT VC or equivalent selective disclosure
- Implement and test OpenID4VCI and OpenID4VP profiles
- Build signed verifier metadata, trust lists, and privacy-preserving revocation/status
- Add multilingual, transliteration, script, and accessible-assistance workflows

## Phase 3 — key, wallet, and recovery security

- HSM-backed issuer keys with ceremony, rotation, transparency, and compromise response
- Hardware-backed holder keys and WebAuthn/passkeys with transaction confirmation
- Secure device change, account recovery, guardianship, death/incapacity, and fraud holds
- Pairwise or unlinkable identifiers to resist cross-verifier correlation

## Phase 4 — operations and assurance

- Independent application, cryptographic, privacy, and infrastructure audits
- Fraud operations, officer anomaly detection, dual control, and insider-risk monitoring
- High-availability status, atomic replay protection, disaster recovery, and DDoS resilience
- Red-team exercises and vulnerability disclosure program
- Outcome monitoring for discriminatory or coerced disclosure
- Published service levels, transparency reports, and external oversight

No production phase should begin merely by replacing synthetic data with real data. Authority, necessity, governance, recourse, and independent assurance are prerequisites, not follow-up features.
