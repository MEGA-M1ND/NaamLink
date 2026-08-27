# NaamLink single-instance deployment checklist

This is a plan for an authorized deployment. It does not claim that deployment has occurred.

## Host and container

- [ ] Build the reviewed source into the standalone Docker image.
- [ ] Run exactly one application replica on one long-lived host; disable scale-to-zero and automatic horizontal scaling.
- [ ] Bind the container-published port only to the host loopback interface: `--publish 127.0.0.1:3000:3000`.
- [ ] Block inbound public TCP/3000 in the cloud firewall, host firewall, security group, and router policy.
- [ ] Confirm an external client cannot connect directly to port 3000.
- [ ] Keep the container's internal listener and Dockerfile `EXPOSE 3000`; neither publishes the port unless the host explicitly maps it.
- [ ] Configure restart policy and sufficient memory/CPU for the single process.

## HTTPS reverse proxy

- [ ] Expose only HTTPS/443 publicly; redirect HTTP/80 to HTTPS.
- [ ] Terminate TLS with a valid certificate and modern protocol/cipher settings.
- [ ] Proxy to `http://127.0.0.1:3000` only.
- [ ] Delete/overwrite inbound `X-Forwarded-For` and `X-Real-IP`; set both from the proxy-observed client address.
- [ ] Set the correct `Host` and forwarded-protocol headers.
- [ ] Add connection, request-rate, concurrent-request, header-size, and request-body limits.
- [ ] Use short upstream connect/read/write timeouts with safe 4xx/5xx responses.
- [ ] Do not cache `/api/*` responses.

## Runtime configuration

- [ ] Generate fresh Ed25519/session values only after deployment is authorized.
- [ ] Store `NAAMLINK_ISSUER_PRIVATE_JWK` and `NAAMLINK_SESSION_SECRET` in the host runtime secret manager; never place them in Git, an image layer, shell history, CI output, or application logs.
- [ ] Keep secrets stable across container restarts for the submission window.
- [ ] Apply the reviewed session defaults from `.env.example`, changing them only with documented capacity reasoning.
- [ ] Confirm invalid/missing production secrets prevent readiness.

## Health and operations

- [ ] Require `GET /api/health` to return HTTP 200 before the proxy admits traffic.
- [ ] Mark the instance unhealthy after repeated non-200 responses; alert rather than start a second application replica.
- [ ] Monitor container restarts, memory, CPU, HTTP status distribution, creation rejections, LRU evictions, and session expiry events.
- [ ] Verify operational events contain no IP, session ID, cookie, token, credential, or identity values.
- [ ] Back up deployment configuration—not process-local demo state or synthetic sessions.

## Pre-publication tests

- [ ] Open two simultaneous incognito sessions; complete different steps and confirm role, state, reset, consent, and audit isolation.
- [ ] Send spoofed `X-Forwarded-For` and `X-Real-IP` values through the public endpoint; confirm the trusted proxy overwrites them and creation throttling still groups requests by the observed client address.
- [ ] Restart the container with unchanged runtime secrets; confirm `/api/health` returns 200 and disclose that prior process-local journeys were intentionally lost.
- [ ] Run the full citizen → officer → citizen-consent → verifier journey.
- [ ] Run missing-evidence, excessive-request, replay, wrong-audience, wrong-session, tamper, expiry, suspension, and revocation checks.
- [ ] Test mobile layout and keyboard navigation on the public HTTPS origin.
- [ ] Test from a separate external network/device and confirm the link opens without access approval.
- [ ] Confirm direct access to `public-host:3000` fails while HTTPS/443 succeeds.
- [ ] Recheck secure cookie attributes, IST timestamps, reset behavior, safe failures, and every submission link.

## Exact authorized Docker shape

The parent environment must already contain values injected by the host secret manager. Do not paste secret values into this command or a committed file.

```powershell
docker build --pull --tag naamlink-demo:submission .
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
