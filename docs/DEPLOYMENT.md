# Deployment guide

This repository is prepared for one web frontend and one signaling process. No site, release, remote push or account setting was created by implementation. The owner controls publication.

## Local release gate

Use the root lockfile on Node 24. Run the commands in [README](../README.md). The Playwright release test expects the default localhost configuration. Build with production environment values separately. The only public frontend variable is VITE_SIGNALING_URL. Vite embeds that origin in the client and content security policy, so a change needs a rebuild.

## Signaling on Render

1. After authorization, connect the repository root as a single Node web service, using render.yaml or the settings below. Reserve a controlled HTTPS web origin. Configure the backend before inviting guests.
2. Build with `npm ci --include=dev && npm run build:signaling`. Start with `npm run start:signaling`. The process binds 0.0.0.0 and Render’s PORT. Use /healthz. No persistent disk is required.
3. Set NODE_ENV to production, PUBLIC_WEB_URL to the exact frontend HTTPS origin and ALLOWED_ORIGINS to a comma-separated list including it. Do not append a slash or path. Add only specific controlled preview origins. If the frontend origin changes, update both values and restart.
4. Leave STUN_URLS empty for host-only ICE or provide authorized comma-separated stun:host:port endpoints. No TURN URLs are accepted. Keep TRUST_ONE_PROXY false until verifying the final incoming X-Forwarded-For entry is supplied by a trusted proxy. Sharing an ingress address can cause rate limiting across clients.
5. The default invitation, room idle, absolute and disconnect timeouts are in .env.example. Use one instance. Restarts discard all admissions and reconnect credentials. [Render’s web service documentation](https://render.com/docs/web-services) covers port binding. [Free-service limits](https://render.com/docs/free) include spin-down after 15 idle minutes. Allow for cold starts, restarts and account limits. The [Blueprint specification](https://render.com/docs/blueprint-spec) documents the manual deployment trigger.

## Frontend on Vercel

Import the same repository at its root with the Vite preset. The root vercel.json specifies `npm ci`, `npm run build:web`, and `apps/web/dist`. Set VITE_SIGNALING_URL to the Render HTTPS origin without a trailing slash. A Vercel build without an HTTPS origin fails closed. The explicit [SPA rewrites](https://vercel.com/docs/frameworks/frontend/vite) for /join, /settings and /help leave static files alone. Configure the same web origin on the backend.

## Verification after owner-authorized publication

- Request the signaling HTTPS /healthz endpoint and check version 1 and ok. Check /api/config for intended STUN only. Reject a request with an unapproved Origin.
- Refresh /join directly. Confirm successful scripts, workers, stylesheet and logo, no mixed content, correct CSP, and a WSS upgrade from the approved site only.
- Pair with a real phone QR, confirm fragment removal, test PIN, rotate and revoke. Copy the link and test six-digit entry independently. Confirm no file, clipboard or video data is sent to signaling.
- Run [physical acceptance](TESTING.md) before a release. Test cold start and state loss with permission. Do not rely on old QR codes after restart. The CI workflow runs on push and pull request. It does not publish.

## Trusted local HTTPS alternative

Use a locally trusted development certificate and a reverse proxy under your control for both web and signaling. Forward WebSocket upgrades and use the exact HTTPS proxy origins in the environment. Build the static frontend with the HTTPS backend origin. The phone must trust the certificate and reach both names. Plain LAN HTTP can disable the storage and clipboard APIs. Do not disable browser security or open a public tunnel as a workaround.
