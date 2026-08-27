# Submission-readiness hardening report

Date: 27 August 2026 (IST)

## Outcome

NaamLink is ready for a single-instance public-demo deployment after the remaining host-specific steps below. No deployment, commit, push, live government access, real personal data, private API use, blockchain, LLM matching, or full SD-JWT implementation was performed.

## Changes made

- Replaced per-service ephemeral issuer keys with one validated Ed25519 key provider. Production requires a runtime `NAAMLINK_ISSUER_PRIVATE_JWK`; development keeps an HMR-stable process fallback. Private keys remain server-only and uncommitted.
- Added signed, HTTP-only, SameSite=Strict demo-session cookies; production uses the `__Host-` prefix and `Secure`. Roles and state are server-side and isolated per visitor.
- Added configurable idle/absolute expiry, periodic cleanup, inactive-session LRU eviction, client-IP creation throttling, redacted lifecycle events, and in-flight session leases; serialized each session's domain operations so concurrent verification accepts a nonce at most once.
- Added standalone Docker configuration, runtime-secret generation, a readiness endpoint, production CSP/HSTS, and a production-mode smoke runner whose temporary keys exist only in memory.
- Renamed the proof to **minimum-disclosure transaction proof**. UI/docs state that the issuer service signs a new JWT, not an SD-JWT-derived disclosure or citizen hardware proof-of-possession. SD-JWT VC remains roadmap-only.
- Relabelled all synthetic inputs as **simulated source-attested records**; no source signature is claimed or verified.
- Added a visible synthetic university-registry evidence chain sharing the degree and student references. Server policy blocks `P KARTHIK` approval when it is absent or inconsistent.
- Added safe initialization/error states, fixed IST timestamps, removed mobile bottom-navigation overflow, and expanded accessible labels and keyboard-visible focus behavior.
- Updated README, architecture, threat model, credential format, demo script, production roadmap, and submission kit with accurate limitations and required submission sections.

## Verification evidence

| Gate | Result |
|---|---|
| `npm run typecheck` | Pass |
| `npm run lint` | Pass, zero warnings |
| `npm test` | Pass: 55 tests in 8 files |
| `npm run prisma:generate` | Pass |
| `npm run demo:reset` | Pass |
| `npm run build` | Pass: Next.js 16.3.3 standalone production build |
| `npm run test:e2e` | Pass: 6 Chromium flows |
| `npm run test:e2e:production` | Pass: 2 standalone production API flows |
| `npm audit --audit-level=high` | Pass: 0 vulnerabilities |
| Desktop/mobile visual inspection | Pass at desktop and 390 × 844; no console warnings/errors and no document-width overflow |

The tests cover two simultaneous isolated browser contexts, reset isolation, the required ambiguity evidence chain, concurrent nonce consumption, sequential replay rejection, wrong audience, revocation, wrong demo session, tampering, expiry, fake verifier, secure production cookie/header attributes, missing-secret health failure, cross-origin denial, invalid requests, IST timestamps, mobile overflow, and the full citizen → officer → verifier journey.

A standard Codex Security scan completed as `bfc1c647-29ff-4ad8-8493-b9a8af484e14`. It found the concurrent replay race and anonymous resource-state growth; both were fixed and regression-tested after the scan. The scan's independent worker attempts were unavailable because the account's subagent usage limit was reached, so its documented parent-led fallback was used.

## Intended public host and remaining risks

- Deploy exactly **one long-lived Node process/container**, one replica, no scale-to-zero, over HTTPS. Process-local state is intentionally not multi-instance-safe.
- Put fresh values from `npm run demo:secrets` in the host's runtime secret manager. Never place them in source, image layers, build arguments, logs, or the submission.
- Keep host-level connection and request-body limits. Repository session creation is now throttled per derived client IP, expired state is swept, and inactive LRU state is evicted at capacity; a distributed attacker can still create churn or evict inactive demo journeys.
- The public URL is still the README placeholder and was not deployed or tested because deployment was not authorized.
- Docker configuration was source-reviewed and the standalone build passed, but an image build was not run because Docker is not installed in this environment.
- State, nonce registry, throttling, status, and audit remain process-local. Production needs a shared transactional store and atomic nonce operation.
- Demo roles are mock authentication. Records and source attestations are synthetic. The proof is not SD-JWT VC, and session binding is not hardware holder signing.
- Accessibility checks were practical DOM, keyboard-focus, labelled-control, and responsive-layout checks; this is not formal WCAG certification or assistive-technology testing.

## Exact local commands

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run prisma:generate
npm run demo:reset
npm run build
npm run test:e2e
npm run test:e2e:production
npm audit --audit-level=high
```

For an authorized public deployment:

```bash
npm run demo:secrets
docker build -t naamlink-demo .
```

Configure secrets at runtime, start one instance, then require `/api/health` to return HTTP 200 before exposing the link.

## Final submission checklist

- [ ] Replace the README live-demo placeholder with the final HTTPS URL.
- [ ] Configure fresh issuer/session secrets in the runtime secret manager.
- [ ] Confirm one replica, no scale-to-zero, health check, host rate/body limits, and HTTPS.
- [ ] Run both incognito sessions against the real public URL; confirm one journey does not change the other.
- [ ] Re-run citizen journey, replay, wrong audience, wrong session, revocation, and reset against the public URL.
- [ ] Test the public URL signed out, on a second device/network, and without an access request.
- [ ] Record a video under two minutes: citizen demo in minute one, implementation/choices in minute two.
- [ ] Keep the project summary under 250 words and use the correct partner-email rule.
- [ ] Verify every video, code, and public-demo link immediately before submission.
- [ ] Submit before **28 August 2026 at 8:00 PM IST**; target at least two hours early.
- [ ] Do not add real identifiers, government logos implying endorsement, unlicensed assets, live-system calls, or claims of official status/conformance.
