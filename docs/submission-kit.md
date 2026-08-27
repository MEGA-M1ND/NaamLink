# NaamLink submission kit

## Project summary — 194 words

NaamLink helps a citizen prove that different names across legitimate documents belong to the same person—without repeatedly sharing affidavits, photocopies, or their complete identity history.

In our synthetic demo, Prasanna Karthik Vivekanandan appears as `PRASANNA KARTHIK V`, `V PRASANNA KARTHIK`, `P KARTHIK`, and other variants. A deterministic, explainable rules engine identifies token-order changes, missing tokens, and evidence-supported abbreviations. Ambiguous initials never become an automatic identity decision: the `P KARTHIK` relationship also requires a visible synthetic university-registry record sharing the same student and degree references. Similarity and judgment alone are insufficient.

Once approved, NaamLink issues an Ed25519-signed Name Equivalence Credential. When a fictional university needs to verify `P KARTHIK` on one degree, the citizen sees the requester, exact purpose, disclosed fields, hidden fields, retention, and expiry before consenting. The issuer service creates a fresh five-minute minimum-disclosure transaction proof for that relationship only—not the citizen’s other documents or aliases.

NaamLink is stronger than a document-matching interface because its interactive Security Lab demonstrates infrastructure controls end to end: ambiguous approval without required evidence is rejected, unrelated name-history requests are rejected, replayed proofs fail after nonce consumption, wrong-audience and stolen-session proofs fail, tampering breaks the signature, and suspension or revocation takes effect immediately.

This is a standards-inspired hackathon reference implementation using synthetic data only. Its records are simulated source attestations, its proof is not SD-JWT selective disclosure, and its session binding is not hardware holder signing. It is not an official government product or a claim of formal VC/OpenID conformance.

## Two-minute video script

Target runtime: **1:52–1:58**. Keep cursor movement rehearsed and avoid waiting on screen transitions.

### 0:00–1:00 — Citizen demo

**0:00–0:10 — Overview**

“The same person’s name often appears differently across legitimate documents. Today, citizens repeatedly submit photocopies, affidavits, and personal explanations. NaamLink establishes that relationship once and lets the citizen share only the proof needed.”

**0:10–0:24 — Documents and ambiguity**

Open **My documents**, then **Application**.

“These are simulated source-attested synthetic records, not real source signatures. Our deterministic engine explains token order and evidence-supported abbreviations. It never treats similarity as identity: `P KARTHIK` also needs the visible registry evidence chain.”

**0:24–0:37 — Issued credential**

Open the pre-issued **Credential**.

“The officer decides each relationship separately. Approved relationships enter an Ed25519-signed credential; rejected ones do not. There is no complete Aadhaar number in it.”

**0:37–0:54 — Consent and verification**

Open the pre-created **Request**, show disclosure/hidden fields, then verification result.

“For this scholarship, the citizen approves one degree-name relationship, one purpose, and a 30-day retention notice. The issuer service signs a fresh minimum-disclosure transaction proof that expires in five minutes and reveals no unrelated aliases.”

**0:54–1:00 — Security hook**

Open **Security Lab**.

“The trust claim is testable. Let’s try to break it.”

### 1:00–2:00 — How and why

**1:00–1:26 — Live attacks**

Run approval-without-evidence, excessive name history, and replay quickly.

“The same server policy blocks an officer without university evidence and rejects an unrelated complete-name-history request. A consumed nonce blocks replay; audience, tamper, revocation, and demo-session binding are enforced too. We do not claim hardware holder signing.”

**1:26–1:44 — Architecture**

Open **Architecture**.

“We built a modular Next.js and TypeScript service using Zod and the maintained JOSE library—not custom cryptography, AI identity matching, blockchain, or a live government API. The registry stores issuer keys and credential status, never a searchable alias database.”

**1:44–1:56 — Honesty and close**

Open **Privacy** or show the disclaimer.

“Everything here is synthetic. This is standards-inspired, not government-approved or formally conformant. NaamLink turns repeated paperwork into a consented, minimal, machine-verifiable proof.”

## Submission checklist

Deadline: **August 28, 2026 at 8:00 PM IST — no grace period.** Aim to submit a final version at least two hours early.

- [ ] Public HTTPS link opens in a private/incognito browser without requesting access
- [ ] No login is required, or synthetic mock credentials are printed beside the login
- [ ] Reset demo works after a clean browser load
- [ ] Citizen → officer → verifier golden journey works on the public build
- [ ] Security Lab visibly demonstrates missing-evidence rejection, excessive-name-history rejection, minimum disclosure, replay, audience, tampering, revocation, fake verifier, and demo-session binding
- [ ] Video is **under 2:00**, link is public, playback works without access request, and audio is clear
- [ ] First video minute is citizen demo; second minute explains implementation and choices
- [ ] Project summary is under 250 words
- [ ] Partner email is included only if both teammates registered; blank if solo
- [ ] Every submitted link is tested from a signed-out/private browser and a second device/network
- [ ] Synthetic-data and unofficial-reference-implementation disclaimers remain prominent
- [ ] No government logos, real identifiers, passwords, OTPs, payments, health data, scraping, private APIs, or live-system tests
- [ ] Repository/license review confirms every code dependency and asset is permitted

## Public-link smoke test

After deployment is separately authorized, test:

```bash
curl -I https://YOUR-PUBLIC-URL.example
```

Then use two simultaneous incognito profiles to confirm state isolation. In one, complete Reset → application → individual review → issuance → request → consent → verification → replay rejection → wrong-audience rejection → revocation rejection. Confirm the second profile remains unchanged. Do not test or direct any request toward a live government domain or system.
