# Prototype credential and transaction-proof format

NaamLink uses JOSE Ed25519 compact JWTs because they are mature, inspectable, and work locally. The format is deliberately labelled `v0.1-prototype`; it is not a formally conformant W3C Verifiable Credential, SD-JWT VC, OpenID4VCI, or OpenID4VP implementation.

## Credential

The protected header contains `alg=EdDSA`, an issuer key ID, and `typ=JWT`. Claims contain the credential ID, opaque subject, canonical name, only individually approved relationships, issuer, issuance and expiry, status reference, relationship type, and schema identifier. Complete Aadhaar numbers are forbidden.

## Minimum-disclosure transaction proof

After one recorded, unexpired, terminal consent decision, the issuer service creates and signs a fresh token limited to the required relationship. It binds the claim result, degree reference, submitted/current names, issuer, credential ID, audience, purpose, unique nonce, request transaction, demo-session binding, proof profile, issuance, and an expiry no later than five minutes or the parent request expiry. It uses `proof_profile=minimum_disclosure_transaction_jwt_v1` and `typ=naamlink-transaction-proof+jwt`.

Verification checks issuer trust, both issuer-service signatures, audience, nonce, replay state, expiry, credential status, open-dispute state, approved relationship, request validity, signed transaction context, session binding, and consent scope. The nonce is consumed only after all checks succeed. This token is newly issued rather than cryptographically derived from the credential, so NaamLink calls it a minimum-disclosure transaction proof—not selective disclosure. It is not signed by a citizen-held or hardware key.

## Production delta

Adopt conformant W3C VC and SD-JWT VC selective-disclosure libraries, hardware holder keys, OpenID4VC exchange protocols, pairwise identifiers, privacy-preserving status, HSM-backed rotating issuer keys, conformance suites, and independent audits.
