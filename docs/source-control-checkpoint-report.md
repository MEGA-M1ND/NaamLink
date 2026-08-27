# NaamLink source-control checkpoint report

Date: 27 August 2026 (IST)

## Checkpoint status

The intended NaamLink repository is staged and ready for an explicitly authorized initial commit. No commit, branch rename, remote creation, secret generation, push, tag, or deployment was performed.

Recommended initial commit message:

```text
Build NaamLink hackathon prototype
```

## Repository safety results

- `.gitignore` excludes all `.env*` files except `.env.example`, `node_modules`, `.next`, coverage, Playwright reports/results, logs, temporary/editor/OS files, generated Prisma output, and common generated private-key/secret formats.
- `.dockerignore` excludes the same high-risk build artifacts plus the unrelated local research-report files.
- The only environment file present is `.env.example`; its secret fields are empty placeholders.
- A redacted scan of tracked and untracked source candidates found no embedded NaamLink issuer private JWK value, session-secret value, literal private JWK `d` field, PEM private key, JWT-like literal, common provider token, or static password assignment.
- `scripts/generate-demo-secrets.ts` intentionally generates and prints new values only when an operator runs it. It contains no embedded secret and was not executed in this pass.
- Host publication examples use `127.0.0.1:3000:3000`. Dockerfile `EXPOSE 3000`, internal `PORT=3000`, and its loopback health check do not publish the port on the host.
- `git diff --cached --check` passes after correcting two Markdown whitespace defects.
- A formal diff scan could not start because this unborn branch has no resolvable `HEAD`; the tool made no changes. Repository-wide redacted scanning, caller/configuration review, staged-list inspection, and all runtime gates were completed instead.

## Items intentionally excluded from the checkpoint

These four untracked files form a separate public-services research-report toolchain and are not referenced by NaamLink source or documentation:

- `Indian_Digital_Public_Services_Citizen_Pain_Points.docx`
- `audit_report_docx.py`
- `build_report.py`
- `report-source.md`

The DOCX is macro-free and contains no embedded objects, external-link parts, NaamLink secret names, or literal private-JWK fields. The files remain visibly untracked for an explicit keep/delete/separate-checkpoint decision; they were not silently ignored or removed.

## Quality gates

| Command | Result |
| --- | --- |
| `npm ci` | Pass: 411 packages installed; zero vulnerabilities reported |
| `npm run typecheck` | Pass |
| `npm run lint` | Pass, zero warnings |
| `npm test` | Pass: 55 tests in 8 files |
| `npm run prisma:generate` | Pass |
| `npm run demo:reset` | Pass |
| `npm run build` | Pass: Next.js 16.3.3 production build |
| `npm run test:e2e` | Pass: 6 Chromium flows |
| `npm run test:e2e:production` | Pass: production build plus 2 public-smoke flows |
| `npm audit` | Pass: 0 vulnerabilities |

The first sandboxed `npm ci` attempt could not access the Windows user npm cache; the approved cache-access rerun passed. The first sandboxed `npm audit` attempt could not reach the registry audit endpoint; the approved network rerun passed. npm emitted a non-blocking deprecation notice for the currently locked ESLint 9.39.5 package.

## Staged files

The initial checkpoint contains 58 files after this report is staged:

```text
.dockerignore
.env.example
.gitignore
AGENTS.md
CLAUDE.md
Dockerfile
README.md
docs/architecture.md
docs/credential-format.md
docs/demo-script.md
docs/final-pre-deployment-report.md
docs/hostile-four-party-review.md
docs/production-roadmap.md
docs/single-instance-deployment-checklist.md
docs/source-control-checkpoint-report.md
docs/submission-kit.md
docs/submission-readiness-report.md
docs/threat-model.md
e2e/golden.spec.ts
e2e/public-smoke.spec.ts
eslint.config.mjs
next-env.d.ts
next.config.ts
package-lock.json
package.json
playwright.config.ts
playwright.production.config.ts
postcss.config.mjs
prisma/schema.prisma
scripts/generate-demo-secrets.ts
scripts/reset-demo.ts
scripts/start-production-smoke.ts
src/app/api/demo/route.ts
src/app/api/health/route.test.ts
src/app/api/health/route.ts
src/app/api/session/route.test.ts
src/app/api/session/route.ts
src/app/globals.css
src/app/layout.tsx
src/app/page.tsx
src/components/naamlink-app.tsx
src/domain/demo-session.test.ts
src/domain/demo-session.ts
src/domain/issuer-keys.ts
src/domain/name-analysis.test.ts
src/domain/name-analysis.ts
src/domain/rate-limit.test.ts
src/domain/rate-limit.ts
src/domain/seed.ts
src/domain/service.test.ts
src/domain/service.ts
src/domain/session-config.test.ts
src/domain/session-config.ts
src/domain/session-store.test.ts
src/domain/session-store.ts
src/domain/types.ts
tsconfig.json
vitest.config.ts
```

## Commands to run only after authorization

Initial commit:

```powershell
git commit -m "Build NaamLink hackathon prototype"
```

Create the target public GitHub repository without attaching or pushing this checkout:

```powershell
gh repo create <github-owner>/NaamLink --public --description "NaamLink synthetic identity-equivalence hackathon prototype"
```

Add the remote and standardize the local branch name:

```powershell
git remote add origin https://github.com/<github-owner>/NaamLink.git
git branch -M main
```

Push the initial branch:

```powershell
git push --set-upstream origin main
```

Create and push the immutable submission tag later, after the public build and links are final:

```powershell
git tag --annotate submission-2026-08-28 --message "NaamLink hackathon submission"
git push origin submission-2026-08-28
```

## Deployment plan

Use [single-instance-deployment-checklist.md](single-instance-deployment-checklist.md). It requires one long-lived replica, no scale-to-zero, loopback-only port publication, public firewall denial for port 3000, stable runtime secrets, trusted proxy header replacement, health-gated traffic, request/body/connection limits, isolation and spoofing tests, restart readiness, and public mobile/external-network smoke testing.
