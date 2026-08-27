# NaamLink final pre-deployment report

Date: 27 August 2026 (IST)

## Outcome

**Fixed and verified for the supported single-instance public hackathon demo.** No product features, database, real authentication, government integration, SD-JWT implementation, persona, or UI redesign was added. No commit, push, deployment, or live external-system test was performed.

The previously validated anonymous capacity-exhaustion and non-expiring server-session paths no longer reproduce in their original form. Session creation is throttled, inactive LRU entries are evicted at the configured bound, idle and absolute lifetimes are enforced, and stale signed cookies receive a newly generated session/cookie instead of silently recreating the expired server session. Existing unexpired sessions retain normal role switching and isolated state.

## Files changed in this pass

- `.env.example`
- `README.md`
- `docs/architecture.md`
- `docs/hostile-four-party-review.md`
- `docs/submission-readiness-report.md`
- `docs/final-pre-deployment-report.md`
- `src/app/api/demo/route.ts`
- `src/app/api/session/route.ts`
- `src/app/api/session/route.test.ts`
- `src/domain/demo-session.ts`
- `src/domain/session-config.ts`
- `src/domain/session-config.test.ts`
- `src/domain/session-store.ts`
- `src/domain/session-store.test.ts`

The repository has no commits and every file is currently untracked, so `git diff` and `git diff --stat` have no baseline and show no patch. `git status --short` was therefore used alongside direct file/caller inspection. No commit was created.

## Controls added

- Configurable maximum active-session count.
- Configurable idle TTL and hard absolute server-side expiry.
- Browser cookie Max-Age aligned to the absolute server lifetime.
- Periodic cleanup timer with `unref()` so it does not keep the process alive.
- Inactive-session LRU eviction at capacity.
- Safe capacity rejection when every candidate has an active operation.
- Per-client-IP session-creation throttle with bounded rate-limit buckets and a shared `unknown` bucket for invalid/absent addresses.
- In-flight operation leases; expiry cleanup and LRU eviction skip a session until its API operation finishes.
- Stale/expired session IDs cannot recreate state through `/api/demo`; `/api/session` creates a fresh signed cookie and state.
- Metadata-only operational events for expiry, eviction, rate rejection, and capacity rejection. Events contain event type, reason, active count, and timestamp—never session IDs, IPs, cookies, tokens, credentials, or identity attributes.
- Strict positive integer/range validation for every lifecycle variable; idle TTL cannot exceed absolute TTL.

Default public-demo configuration:

| Variable | Default |
| --- | ---: |
| `NAAMLINK_SESSION_MAX_ACTIVE` | 250 sessions |
| `NAAMLINK_SESSION_IDLE_TTL_SECONDS` | 1800 (30 minutes) |
| `NAAMLINK_SESSION_ABSOLUTE_TTL_SECONDS` | 14400 (4 hours) |
| `NAAMLINK_SESSION_CLEANUP_INTERVAL_SECONDS` | 60 |
| `NAAMLINK_SESSION_CREATION_LIMIT` | 12 |
| `NAAMLINK_SESSION_CREATION_WINDOW_SECONDS` | 60 |
| `NAAMLINK_SESSION_CREATION_BUCKET_LIMIT` | 1000 |

## Test evidence

| Command | Result |
| --- | --- |
| `npm run typecheck` | Pass |
| `npm run lint` | Pass, zero warnings |
| `npm test` | Pass: 55 tests in 8 files |
| `npm run prisma:generate` | Pass |
| `npm run demo:reset` | Pass |
| `npm run build` | Pass: Next.js 16.3.3 production build |
| `npm run test:e2e` | Pass: 6 Chromium flows |
| `npm run test:e2e:production` | Pass: production build plus 2 public-smoke flows |

The focused fake-timer tests cover idle expiry, activity-resistant absolute expiry, capacity enforcement with all candidates active, LRU selection, per-IP creation rejection, cross-session state/role isolation, periodic cleanup, in-flight cleanup safety, redacted events, configuration defaults, invalid configuration, and client-address bucketing. Development Playwright initially could not launch browser workers inside the restricted sandbox; the approved local-browser rerun passed. This was an execution-environment restriction, not an application failure.

## Remaining risks

- State, nonce consumption, throttles, and operational events remain process-local. Run exactly one long-lived replica with no scale-to-zero.
- Restart still clears all sessions and audit state. Signing/session-secret rotation still has no overlap window.
- LRU eviction deliberately sacrifices the least-recently-used inactive demo journey to admit a new visitor. A distributed attacker can still create churn across many source addresses.
- Client-IP throttling depends on the public reverse proxy replacing untrusted `X-Forwarded-For`/`X-Real-IP` input. Direct exposure or append-only proxy behavior can permit spoofing.
- Operational lifecycle events are redacted but not durable or independently anchored.
- Mock role switching is not real party authentication; all records remain synthetic.
- The public URL is still a placeholder and has not been deployed or tested because deployment authorization was not provided.

## Exact deployment commands

Run the verified source gates:

```powershell
npm ci
npm run typecheck
npm run lint
npm test
npm run prisma:generate
npm run demo:reset
npm run build
npm run test:e2e
npm run test:e2e:production
```

Generate fresh secrets once and transfer them directly into the host's runtime secret manager; do not save them in the repository or CI logs:

```powershell
npm run demo:secrets
```

Build the standalone container:

```powershell
docker build --pull --tag naamlink-demo:submission .
```

After the host secret manager has populated `NAAMLINK_ISSUER_PRIVATE_JWK`, optional `NAAMLINK_ISSUER_PUBLIC_JWK`, and `NAAMLINK_SESSION_SECRET` in the parent environment, run exactly one instance:

```powershell
docker run --detach --name naamlink-demo --restart unless-stopped --publish 127.0.0.1:3000:3000 `
  --env NAAMLINK_ISSUER_PRIVATE_JWK `
  --env NAAMLINK_ISSUER_PUBLIC_JWK `
  --env NAAMLINK_SESSION_SECRET `
  --env NAAMLINK_SESSION_MAX_ACTIVE=250 `
  --env NAAMLINK_SESSION_IDLE_TTL_SECONDS=1800 `
  --env NAAMLINK_SESSION_ABSOLUTE_TTL_SECONDS=14400 `
  --env NAAMLINK_SESSION_CLEANUP_INTERVAL_SECONDS=60 `
  --env NAAMLINK_SESSION_CREATION_LIMIT=12 `
  --env NAAMLINK_SESSION_CREATION_WINDOW_SECONDS=60 `
  --env NAAMLINK_SESSION_CREATION_BUCKET_LIMIT=1000 `
  naamlink-demo:submission
```

Terminate TLS at a trusted reverse proxy, replace forwarding headers there, restrict the application to one replica, and require `/api/health` to return HTTP 200 before publishing the URL.

## Public smoke-test checklist

- [ ] Replace the README live-demo placeholder with the final HTTPS URL.
- [ ] Confirm the URL opens signed out without an access request.
- [ ] Confirm `/api/health` returns 200 and `multiInstanceSafe` remains false.
- [ ] Inspect `Set-Cookie`: `__Host-` name, `Secure`, `HttpOnly`, `SameSite=Strict`, `Path=/`, and expected Max-Age.
- [ ] Complete the citizen → officer → issuer → citizen-consent → verifier journey.
- [ ] Run two simultaneous incognito journeys and confirm state/reset/role isolation.
- [ ] Run missing-evidence, excessive-request, replay, wrong-audience, wrong-session, tamper, expiry, suspension, and revocation scenarios.
- [ ] Leave one test session idle past the configured TTL and confirm safe reinitialization.
- [ ] Confirm expiry/eviction/rejection operational events contain no cookie, token, IP, session ID, or identity fields.
- [ ] Confirm the reverse proxy overwrites forwarding headers and applies connection/body/request limits.
- [ ] Verify mobile layout, keyboard focus, labels, contrast, IST timestamps, reset, and safe error states on the public origin.
- [ ] Recheck every submission link immediately before the deadline.
