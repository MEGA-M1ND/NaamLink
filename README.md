# NaamLink

> Different names. One verified identity.

NaamLink is a hackathon prototype for reviewing legitimate name representations once and issuing a narrowly scoped proof when an organization needs one. It uses synthetic data exclusively. It is not a government service and is not affiliated with or approved by UIDAI, DigiLocker, Passport Seva, the Income Tax Department, or any government authority.

## Live demo URL

**Public reviewer demo:** [https://naamlink.vercel.app](https://naamlink.vercel.app)

Verified from the public HTTPS URL with signed-out browser contexts, including the complete citizen/officer/verifier journey, two simultaneous isolated sessions, mobile layout, mandatory evidence enforcement, excessive-request rejection, simultaneous replay protection, wrong-audience rejection, and revocation.

## What the prototype demonstrates

- Five simulated source-attested synthetic records for Prasanna Karthik Vivekanandan
- Explainable name comparison without automated identity assignment
- Relationship-level citizen application and individual officer decisions
- A mandatory visible university-registry evidence chain for ambiguous `P KARTHIK`; similarity and officer judgment alone cannot approve it
- Deployment-secret-backed Ed25519 issuer signing
- An issuer-service-signed, five-minute minimum-disclosure transaction JWT bound to one demo session, audience, purpose, transaction, and nonce
- Replay, wrong-audience, expiry, tampering, revocation, fake-verifier, wrong-session, missing-evidence, and excessive-request rejection
- Consent receipts, status controls, and a hash-linked audit trail

The citizen journey remains the core story; the **Security Lab is NaamLink's key technical differentiator** because it makes the infrastructure properties visible and testable. The transaction JWT is not cryptographically derived selective disclosure from the original credential; SD-JWT VC is a roadmap item. The citizen controls consent, while the prototype issuer service signs both the credential and transaction proof. Session binding is not a citizen hardware proof-of-possession claim.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Development mode creates one process-lifetime signing key and session secret when no environment variables are set. Restarting development invalidates earlier proofs and sessions.

Quality gates:

```bash
npm run typecheck
npm run lint
npm test
npm run prisma:generate
npm run build
npm run test:e2e
npm run test:e2e:production
```

`npm run test:e2e:production` generates temporary secrets in memory, starts the production build on port 3100, and runs the public-link-style API journey. It does not write keys to disk.

## Public deployment

Generate fresh values for the host's runtime secret manager:

```bash
npm run demo:secrets
```

Configure `NAAMLINK_ISSUER_PRIVATE_JWK` and `NAAMLINK_SESSION_SECRET` as deployment secrets. `NAAMLINK_ISSUER_PUBLIC_JWK` is optional because it can be derived from the private JWK. Never commit, log, paste into a build argument, or bake the private key into an image. `/api/health` returns `503` in production if required secrets or the selected session backend are unavailable. Every session-control variable is documented in [.env.example](.env.example).

The Vercel deployment uses `NAAMLINK_SESSION_STORE=redis` with a project-scoped Upstash Redis resource. Each visitor receives a signed HTTP-only cookie whose synthetic state, consumed nonces, role, expiry, LRU position, and session-creation throttle are stored server-side. A distributed per-session lock serializes concurrent operations, so two requests cannot both redeem one nonce. Defaults allow 250 active sessions, expire sessions after 30 idle minutes or four absolute hours, evict the least-recently-used inactive session at capacity, and limit each hashed client-IP bucket to 60 new sessions per minute so reviewers behind one shared NAT can use parallel incognito sessions. Expiry, eviction, and rejected creation emit metadata-only events without session IDs, IPs, cookies, tokens, or identity data.

The included Dockerfile retains `NAAMLINK_SESSION_STORE=memory` support for exactly one long-lived instance. That mode is not multi-instance safe and must not be horizontally scaled. Redis improves demo continuity across Vercel Functions, but it is still prototype storage: there is no backup/recovery guarantee, independent audit ledger, production identity authentication, or key-rotation grace period.

## Five-minute walkthrough

1. On **Overview**, inspect the five simulated source-attested records.
2. In **Application**, accept the declaration and submit selected relationships.
3. Switch to **Authorized officer**. Review each relationship; inspect the required registry chain for `P KARTHIK`, then issue.
4. In **Requests**, create the fictional university request, switch to citizen for consent, then verify as the university.
5. Use **Security Lab** for replay, wrong-audience, tampering, revocation, fake-verifier, wrong-session, missing-evidence, and excessive-name-history demonstrations.

See [docs/demo-script.md](docs/demo-script.md) and [docs/submission-kit.md](docs/submission-kit.md).

The completed hardening results, exact verification commands, remaining deployment risks, and final checklist are in [docs/submission-readiness-report.md](docs/submission-readiness-report.md).

The hostile citizen/officer/trust-operator/nationwide review and its ranked P0-P3 findings are in [docs/hostile-four-party-review.md](docs/hostile-four-party-review.md).

The final session-lifecycle controls, verification evidence, deployment commands, and public smoke checklist are in [docs/final-pre-deployment-report.md](docs/final-pre-deployment-report.md).

The loopback-only Docker, trusted HTTPS proxy, firewall, health, and public verification plan is in [docs/single-instance-deployment-checklist.md](docs/single-instance-deployment-checklist.md).

## Architecture and security

- `src/domain/name-analysis.ts`: deterministic, explainable comparison
- `src/domain/service.ts`: authorization, evidence policy, issuer signing, consent, proof verification, status, and audit
- `src/domain/issuer-keys.ts`: validated deployment-secret Ed25519 key loading with a development-only fallback
- `src/domain/demo-session.ts`, `session-config.ts`, `session-store.ts`, and `redis-session-store.ts`: signed cookie identity, configurable lifecycle controls, per-visitor isolation, and Vercel-compatible shared state
- `src/app/api`: same-origin, validated, throttled JSON routes and readiness health check
- `src/components/naamlink-app.tsx`: citizen/officer/verifier UI and Security Lab
- `prisma/schema.prisma`: production-shaped persistence roadmap; it is not the active demo store

The implementation uses JOSE Ed25519 signatures, audience/purpose/nonce/expiry/session binding, one-time nonce consumption, terminal and time-bounded consent decisions, dispute-aware credential status checks, strict Zod validation, server-side demo-role authorization, strict HTTP-only cookies, security headers, and safe error responses. Tokens and private keys are not logged by the application. Audit hashes link changes within this resettable demo state; they do not provide independent immutability.

See [docs/architecture.md](docs/architecture.md), [docs/credential-format.md](docs/credential-format.md), and [docs/threat-model.md](docs/threat-model.md).

## Demo authentication disclaimer

The role switcher is intentionally mock authentication. It does not verify a citizen, government officer, or university employee. A signed session cookie prevents browser-supplied role tampering, but any demo visitor can switch roles inside their own isolated session. The trusted university is a fixed simulated verifier profile, not a live registry lookup or independently authenticated organization. Do not use real identity numbers, passwords, OTPs, payment details, health information, or personal records.

## Prototype limitations

- Synthetic records are labelled **simulated source-attested**; they are not cryptographically signed by real or development source authorities
- One synthetic profile, no real enrollment or government integration
- Shared Redis demo sessions on Vercel; synthetic state is resettable and has no backup/recovery guarantee
- Runtime deployment secret, not an HSM/KMS rotation and recovery lifecycle
- Mock role switching, not production authentication or authorization
- Server-signed proof with demo-session binding, not citizen-held/hardware signing
- New minimum-data JWT, not SD-JWT VC or W3C/OpenID conformance
- Credential-wide suspension/revocation; relationship-scoped lifecycle is not implemented
- Redis-backed request serialization/session-creation throttling, but non-independent audit hashes
- English-only; accessibility checks are practical, not a formal WCAG certification

## Built with Codex

NaamLink was developed and hardened with OpenAI Codex as an engineering assistant. Human review remains responsible for product claims, code, test evidence, security limitations, licences, and the final submission.

## Third-party tools and licences

Runtime libraries are Next.js/React (MIT), JOSE (MIT), Zod (MIT), Lucide React (ISC), Prisma Client (Apache-2.0), and Tailwind CSS tooling (MIT). Development and testing use TypeScript (Apache-2.0), ESLint (MIT), Vitest (MIT), Playwright (Apache-2.0), Prisma CLI (Apache-2.0), and tsx (MIT). Exact versions and transitive packages are recorded in `package-lock.json`. No third-party source data, government logos, paid APIs, LLM matching service, or externally licensed media assets are included.

## Production roadmap

Production would require authorized source integrations, legal and governance review, real verifier onboarding, shared durable state, W3C VC/OpenID4VC and SD-JWT VC conformance, passkeys or hardware holder keys, HSM/KMS key management, privacy-preserving status, recovery, independent security/privacy audits, multilingual accessibility, and dispute/fraud operations. See [docs/production-roadmap.md](docs/production-roadmap.md).
