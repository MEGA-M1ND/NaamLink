# NaamLink hostile four-party review

Review date: 27 August 2026
Scope: the existing synthetic hackathon prototype, including API routes, authorization, evidence policy, credential lifecycle, consent, Security Lab, deployment configuration, tests, and documentation.

## Verdict

**Conditional GO for a clearly labelled, single-instance hackathon demo. NO-GO for production or nationwide use.**

There are no open P0 findings. The server now rejects the two submission-integrity bypasses requested for the Security Lab: an officer cannot approve **P KARTHIK** without the matching synthetic university registry evidence, and a verifier cannot submit an unrelated purpose or excessive name-history field through the request action. Consent is terminal and time-bound, disputed credentials cannot be reactivated or verified, and readiness validates usable signing/session secrets.

Submission remains a no-go until the live URL placeholder is replaced and the deployed public build is smoke-tested. The host must run one long-lived instance with stable secrets and HTTPS. Process restart loses all journeys; horizontal replicas are unsupported; secret/key rotation has no overlap period; all three roles are mock roles controlled by one browser session.

## Four-party assessment

| Perspective | What is enforced | Hostile conclusion |
| --- | --- | --- |
| Citizen | A presentation requires a pending, unexpired request, explicit demo-citizen approval, an unlocked demo wallet, an active credential, and the same session binding. Dispute suspends the credential. | Safe enough for a disclosed single-session demo. It is not real citizen authentication or hardware proof-of-possession: the same visitor can switch roles. |
| Government approving officer | Each relationship is decided individually. **P KARTHIK** approval requires a matching synthetic university record with the same subject, degree, and student references. | The critical evidence policy is server-side. Lifecycle control remains credential-wide, so one relationship cannot be suspended independently. |
| Credential/trust operator | Ed25519 proofs use a configured private JWK in production; readiness performs a real load/self-test. Verification binds nonce, audience, request, credential, purpose, proof profile, session, status, and dispute state. | Adequate for one stable demo process. No durable state, key ring, overlap rotation, external status service, independent audit anchor, or real verifier registry exists. |
| Nationwide ecosystem | No citizen/alias listing API is exposed, request shape is allow-listed, sessions are isolated, and the demo is explicitly synthetic. | Not nationally scalable: mock party authorization, process-local state, a single key, coarse revocation, capacity exhaustion risk, and non-durable audit make production use unsafe. |

## Server-enforcement answers

| Question | Answer and evidence |
| --- | --- |
| Can an officer approve P KARTHIK without mandatory source evidence? | **No.** The officer action returns 409 unless the synthetic university registry chain matches the subject, student, degree, and document references (`src/domain/service.ts:95-98`; evidence matcher in `src/domain/service.ts`). Security Lab scenario A executes the same action against an isolated state with that evidence removed (`src/domain/service.ts:282-294`, `src/domain/service.ts:323-347`). |
| Can one incorrect relationship be suspended without invalidating unrelated relationships? | **No.** Review decisions are relationship-specific, but the issued credential has one global active/suspended/revoked status. Minimal deadline-safe action: disclose this limitation; relationship-scoped credentials or status entries are post-hackathon work (`README.md:102`; `docs/architecture.md`). |
| Can the issuer create a presentation without meaningful citizen authorization? | **Not through the normal API state machine, but authorization is meaningful only inside the demo.** Creation requires an approved, unexpired request and session-bound demo-citizen action (`src/domain/service.ts:201-224`). The visitor can switch among all mock roles; there is no independent citizen identity provider, holder key, or hardware proof-of-possession. |
| Can two simultaneous requests redeem the same nonce? | **Not in the supported single process.** Mutations are serialized and nonce check-and-consume occurs in the exclusive service operation. The two-context Playwright flow and unit coverage pass. Two replicas would have separate nonce sets and are unsupported. |
| Can a verifier request more data than its declared purpose requires? | **Blocked for the exposed prototype request.** The action schema is strict and accepts only the fixed demo verifier profile; extra purpose/field keys return 400 (`src/domain/service.ts:25`). Scenario B submits an unrelated purpose plus complete name history to that same parser (`src/domain/service.ts:285-294`). This is an allow-list, not a general-purpose authorization policy engine. |
| Can one visitor affect another visitor's state? | **No direct cross-session mutation was found.** State is keyed by an authenticated HTTP-only session cookie. Session creation is throttled per derived client IP, expired state is swept, and inactive LRU state can be evicted at capacity. A distributed attacker can still cause churn or evict inactive journeys. |
| Can a disputed credential still be verified? | **No.** Raising a dispute requires an issued credential and suspends it. Issuance and reactivation are blocked while the dispute is open, and verification independently checks for no open dispute (`src/domain/service.ts:109-132`, `src/domain/service.ts:154`, `src/domain/service.ts:263`). |
| Can a verifier enumerate citizens or aliases? | **No enumeration route was found.** A session can access only its own seeded synthetic citizen. The health route reveals only aggregate active-session count, not identities (`src/app/api/health/route.ts:20`). |
| Can audit events be altered without detection? | **Ordinary API callers cannot edit an individual event without breaking the in-memory hash link. Operators/restarts can erase or reconstruct the entire log without independent detection.** Reset is intentional and recorded before the newly seeded state replaces prior history. There is no durable append-only store or external anchor (`src/domain/service.ts:375`; `docs/threat-model.md`). |
| Can key rotation or restart invalidate active demo journeys? | **Yes.** Stable deployment secrets stop per-request key changes, but restart loses process-local sessions and nonces. Rotating either secret invalidates active cookies or proofs; there is no verification key ring or grace window (`src/domain/issuer-keys.ts:21`; `src/domain/demo-session.ts:13`; `README.md:61`). |
| Are “consent,” “holder binding,” “minimum disclosure,” and “source-attested” precise? | **Yes for the present demo after the hardening pass.** UI/docs say demo-citizen approval, server-signed/session-bound proof, **minimum-disclosure transaction proof**, and **simulated source-attested records**. SD-JWT VC and real holder signing are roadmap items, not present claims. |
| Are production capabilities implied where only demo controls exist? | **The reviewed UI/docs now disclose the boundary.** Roles and verifier trust are explicitly simulated, mock authentication is stated, and no government affiliation is claimed. The deployment remains unsuitable for production regardless of wording. |

## Ranked findings

### P0 — none

No path was found that exposes real identity data, accesses a live government system, embeds a production private key, or allows a submission-critical evidence bypass after the fixes below.

### P1 — fixed for submission integrity

#### P1.1 Missing-evidence approval needed an executable hostile scenario

- **Exploit/failure:** UI controls could be mistaken for the policy boundary; a direct officer action must also fail.
- **Current control:** server evidence matcher returns 409, and Security Lab scenario A now removes the university record in an isolated service and attempts the real approval action (`src/domain/service.ts:95-98`, `src/domain/service.ts:323-347`).
- **Residual risk:** records are simulated source-attested data with deterministic hashes, not independently signed source credentials.
- **Minimal fix applied:** executable server-side scenario plus unit and public-flow assertions.
- **Tests:** `src/domain/service.test.ts:157`; `e2e/public-smoke.spec.ts`.

#### P1.2 Excessive verifier request was not strongly demonstrated

- **Exploit/failure:** a verifier submits an unrelated purpose and asks for complete name history.
- **Current control:** strict action parsing rejects unknown purpose/field inputs with 400 (`src/domain/service.ts:25`). Security Lab scenario B uses that same parser (`src/domain/service.ts:285-294`).
- **Residual risk:** this is a fixed-profile allow-list, not extensible purpose governance or a real verifier registry.
- **Minimal fix applied:** strict request schema, hostile scenario, unit and API assertions.
- **Tests:** `src/domain/service.test.ts:158`; `e2e/public-smoke.spec.ts`.

#### P1.3 Consent could outlive or be re-decided after the request

- **Exploit/failure:** delayed approval or a second decision could mint a proof after denial/expiry.
- **Current control:** only pending, unexpired requests can be decided; proof expiry is capped to request expiry (`src/domain/service.ts:201-222`).
- **Residual risk:** role identity is mock and session-local.
- **Minimal fix applied:** terminal/time-bound consent checks and tests.

#### P1.4 Dispute state could be bypassed by lifecycle actions

- **Exploit/failure:** an officer restores active status while a dispute remains open, or a dispute is raised before a credential exists.
- **Current control:** dispute requires an existing credential; it suspends the credential; issuance/reactivation are blocked; verification checks dispute separately (`src/domain/service.ts:109-154`, `src/domain/service.ts:263`).
- **Residual risk:** no dispute-resolution workflow is implemented; reset is the demo recovery path.
- **Minimal fix applied:** fail-closed lifecycle guards and tests.

#### P1.5 Readiness accepted merely present but unusable secrets

- **Exploit/failure:** a public host reports ready with malformed JWK/session-secret values, then fails during the journey.
- **Current control:** readiness loads and self-tests the actual issuer key and validates session-secret quality (`src/domain/issuer-keys.ts:21`; `src/domain/demo-session.ts:13`; `src/app/api/health/route.ts:9-21`).
- **Residual risk:** readiness cannot make process-local storage durable or support rotation.
- **Minimal fix applied:** usable-configuration checks and a malformed-secret regression test (`src/app/api/health/route.test.ts:22`).

### P2 — accepted, disclosed demo limitations

#### P2.1 Credential-wide suspension and revocation

- **Failure:** one disputed relationship invalidates all relationships in the credential.
- **Control:** individual officer decisions prevent rejected relationships from entering the credential; global suspension fails closed.
- **Residual risk:** over-broad denial and poor nationwide lifecycle semantics.
- **Deadline-safe fix:** disclose; do not redesign the credential model before submission.
- **Required future tests:** two credentials/relationships, suspend one status entry, prove the other remains valid.

#### P2.2 Process-local state, replay registry, and audit

- **Failure:** restart erases journeys; multiple replicas can accept the same nonce; key/session-secret rotation invalidates active artifacts.
- **Control:** one configured Ed25519 key, signed cookie, per-session isolation, and single-process mutation queue.
- **Residual risk:** high for any scaled or scale-to-zero host.
- **Deadline-safe fix:** deploy one long-lived HTTPS instance, disable horizontal scaling/scale-to-zero if possible, use stable secrets, and disclose restart behavior.
- **Required future tests:** restart continuity, two-replica replay race, old/new key overlap, durable session/audit recovery.

#### P2.3 Session-capacity churn after bounded remediation

- **Exploit:** distribute creation across enough source addresses to churn inactive demo journeys.
- **Control:** configurable creation throttling, idle/absolute expiry, periodic cleanup, bounded capacity, inactive LRU eviction, and active-operation leases (`src/domain/session-store.ts`; `src/app/api/session/route.ts`).
- **Residual risk:** the controls are process-local and forwarded client addresses depend on a correctly configured trusted hosting proxy.
- **Deadline-safe fix applied:** bounded lifecycle controls plus metadata-only operational events; retain host-level monitoring and request controls.
- **Tests:** fake-timer coverage for idle/absolute expiry, capacity, LRU, throttling, isolation, and in-flight cleanup safety (`src/domain/session-store.test.ts`).

#### P2.4 Audit is detectable only inside one in-memory chain

- **Exploit:** an operator or restart removes/rebuilds the entire audit history; a long-running session also grows its event list.
- **Control:** hash-linked events expose ordinary in-chain mutation and API callers cannot edit events.
- **Residual risk:** no independent non-repudiation, persistence, retention limit, or external anchor.
- **Deadline-safe fix:** describe it as a demo tamper-evident chain, not an immutable audit log.
- **Tests required:** chain-validation test, retention bound, restart persistence, external checkpoint verification.

#### P2.5 Mock party authorization

- **Exploit:** one visitor switches citizen/officer/verifier roles and completes all approvals.
- **Control:** server-side role authorization still separates which action each selected mock role can invoke; the session must traverse the intended state machine.
- **Residual risk:** no separation of duties, real holder authentication, or verifier registration.
- **Deadline-safe fix:** retain prominent demo labels and avoid any production claim.
- **Tests required before real use:** independent principals, issuer authorization, holder proof-of-possession, verifier onboarding, confused-deputy tests.

### P3 — low-severity disclosure/operations items

- The health route exposes the aggregate active demo-session count. Remove it or protect detailed health output before production (`src/app/api/health/route.ts:20`).
- Provisioning prints generated secrets to the invoking operator's terminal. Treat terminal history and CI logs as sensitive; never paste or commit the values (`scripts/generate-secrets.ts`).
- The proof intentionally contains a current name and stable credential identifier, leaving correlation risk even though complete source records/name history are excluded (`docs/threat-model.md`).

## Changes made

- Added executable Security Lab scenarios A and B and surfaced them in the existing lab UI.
- Made verifier request parsing strict.
- Made consent terminal and request-expiry aware; capped proof lifetime to request lifetime.
- Blocked issuance/reactivation/verification while a dispute is open.
- Replaced ambiguous trust wording with demo-accurate labels: simulated verifier, demo-citizen approval, session binding, minimum-disclosure transaction proof, and simulated source-attested records.
- Changed production readiness from presence checks to actual signing-key/session-secret validation.
- Updated README, architecture, credential-format, threat-model, demo-script, and submission documentation.

## Quality gates run

All commands below passed on 27 August 2026:

```powershell
npm run typecheck
npm run lint
npm test
npm run prisma:generate
npm run demo:reset
npm run test:e2e
npm run test:e2e:production
npm audit --audit-level=high
```

Results: 6 test files / 46 unit and integration tests passed; 6/6 development Playwright tests passed; 2/2 production public-smoke tests passed; production build passed; npm reported 0 vulnerabilities. Playwright covered two simultaneous isolated browser contexts, mobile/IST display, full citizen journey, missing-evidence rejection, excessive-request rejection, replay rejection, wrong audience, and revocation. Browser/server launches required local sandbox approval; no external target was contacted.

## Final submission checklist

- [ ] Replace the README live-demo placeholder with the actual HTTPS URL.
- [ ] Configure fresh `ISSUER_ED25519_PRIVATE_JWK` and `DEMO_SESSION_SECRET` deployment secrets; never commit or log them.
- [ ] Run exactly one long-lived application instance; document restart and capacity behavior.
- [ ] Confirm `/api/health` reports ready on the deployed build.
- [ ] Open the public URL signed out and in two simultaneous incognito contexts; verify isolation and reset.
- [ ] Re-run full citizen journey plus Security Lab missing-evidence, excessive-request, replay, wrong-audience, and revocation checks.
- [ ] Verify mobile layout, keyboard navigation, focus visibility, labels, contrast, IST timestamps, secure cookies, and safe error messages on the public origin.
- [ ] Confirm every link opens without requesting access and no real personal data or government logo/affiliation claim is present.
- [ ] Record a video no longer than two minutes: citizen journey in minute one; implementation and tradeoffs in minute two.
- [ ] Submit the under-250-word summary and teammate email details as applicable before 28 August 2026, 8:00 PM IST.
- [ ] Do not describe the build as SD-JWT VC, citizen-held signing, hardware proof-of-possession, a real verifier registry, immutable audit, or production government infrastructure.
