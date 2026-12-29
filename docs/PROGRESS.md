# PeerFlow progress

## Phase 1 • Foundation
Read both specifications. Repository initially contained only the two briefs. Workspaces target Node 24, one monorepo lockfile, browser-only data plane. No attached phone identified. Next check local WebRTC, disk APIs and export in a real browser.

### Desktop feasibility
PASS npm install (0 known vulnerabilities at install), protocol and signaling builds, root typecheck, 3 protocol tests. Chrome 159.0.8154.113 on local arm64 macOS exchanged a real data channel message across independent contexts. tests/probe.mjs verified sync OPFS in worker, 4-byte export/readback. Reported quota 10,737,418,400 bytes for this ephemeral context. Picker API present, native interaction unverified. No physical Android test. Next verify signaling negatives, implement bounded sinks and real queue.

PASS 5 integration tests with real Socket.IO clients covering origins, PIN, rejection, rotation, pending isolation, membership, generation, resume replay, expiration and rate limits.

### Transfer pipeline
PASS bounded ACK window, malformed offset, aggregate fallback limits, ETA/quota checks (6 unit cases total), build, lint and typecheck. First Chrome E2E exposed simultaneous ICE events incorrectly gated as busy and Node --watch restarting on dependency metadata. Fixed both. Code/link acceptance, sequential rejection and cancel passed. Initial QR transfer reached 2.1 MiB at the test’s 7 s download waiter. Raised the transfer wait separately from UI timeouts to test completion on slower SCTP paths. Next verify actual exported bytes in both directions.

### Phase 1 exit
PASS Chrome 159 E2E 3/3 (18.7 s suite). Real QR pixels decoded, paired via fragment, 5 MiB + 31 random bytes to OPFS and browser download matched, reverse 1,025-byte memory download matched, empty OPFS export matched. Distinct contexts, second viewport 390×844. Link/code queues passed again. Physical Mac ↔ Android 2 GiB test OPEN, native picker permission UI unverified. Next add SHA-256, pressure adaptation, pause and retained checkpoints, then collaboration and media.

## Phase 2 • Transfer reliability
PASS 9 unit cases, typecheck, production build, 3 core browser regressions. Recovery initially missed the short active progress state on a fast disk. Switched fault injection to pause on the first observed written ACK. Chrome recovery passed (2.9 s) with a real closed connection, rotated generation, retained OPFS prefix rehash, final SHA-256 and exported random-byte equality. Recovery requires in-memory source and the same room. Next run desktop benchmark plus collaboration, scheduling and media checks.

### Group, clipboard, basket, analytics, benchmark
PASS two additional browser tests (plain text and explicit copy, reverse messaging, owner-approved basket and normal offer, analytics/history clear, three-context mesh with mixed acceptance and leave). Desktop benchmark first run FAILED storage in two isolated contexts after the last 24.23% sample despite reported quota. Fresh persistent temporary receiver profile PASS at 2 GiB including downloaded SHA-256. See TESTING.md for raw methodology and metrics. This does not establish Android export. Next bounded WebM playback and negative tests.

### Phase 2 exit
PASS unit 9/9, typecheck, lint and full Chrome browser suite 10/10 (26.2 s). Added second-resolution scheduling, missed-start logic, preflight refusal with injected low estimate, invalid binary closure/retry, refreshed staged export, 320 px dark mode. Initial parser used segment-relative offsets for the WebM header and rejected the valid sample. Fixed absolute positioning, verified 499-byte initialization and 36 clusters locally. A generated 36 s VP8-only WebM played before EOF with less than 21 s buffered, invalid file rejected. Optional PWA, relay and SAS remain omitted. Next release hardening, clean install, regression and deployment smoke checks.

## Phase 3 • Release validation
Production preview PASS /join, /help, /settings refresh, compiled CSP, /healthz, QR and 1 MiB OPFS worker download. Hardened small-file allocation against tiny frames, bounded media bytes and utility event rates, added server restart/4 simultaneous requests, production configuration and delayed writer ACK cases. PASS 10 unit and 8 integration tests, lint and typecheck. Added CI, Render and repository-root Vercel config. Next clean install and whole-repository verification. Real hosting and physical phone remain unverified.

### Clean installation in the requested repository
PASS npm ci (351 packages audited, 0 reported vulnerabilities, npm install-script warnings), lint, typecheck, 10 unit cases, 8 integration cases, 11 Chrome cases (30.3 s), production build, one compiled release smoke (2.4 s). Direct writable test used a controlled chooser and a real writable handle. Checked macOS 27.3.1, M1 MacBook Air, 8 GiB. Reviewed real desktop and 320 px Chrome screenshots. Updated the Render manual trigger and added a clearer room capacity state. Next check a mismatched digest and upper-bound desktop benchmark, then repeat browser tests.

### Upper-size and corruption checks
PASS direct WebRTC, compiled site, 5 GiB staged in 193.43 seconds, 26.47 MiB/s, exported SHA-256 matched. Renderer RSS sampled at 641.92 MiB before transfer and 795.36 MiB peak. Removed generated multi-GiB inputs. Negative digest injection correctly refused completion but FAILED cleanup on the first run because deleting immediately after terminating a locked worker could leave a file behind. Added explicit worker close before removal and bounded deletion retries. PASS three consecutive mismatch tests including zero residual files. Next repeat full suite and inspect archive.

### Phase 3 exit • local checks complete
PASS final repository run, lint and typecheck, Vitest 10/10, integration 8/8, Chrome 12/12 in 30.6 s, production build and compiled smoke 1/1. The source archive has 109 files including both unmodified briefs, lockfile, scripts, screenshots, documentation and configuration. No generated fixtures, environment secrets or dependencies are in it.

OPEN before public release: follow TESTING.md on physical Mac ↔ Android hardware over a trusted HTTPS origin. Verify real chooser permissions, export and on-device checksum, connection loss and other browsers. The two same-Mac large transfers do not certify those paths. GitHub Actions and the deployed Render/Vercel services have not been run. No push, release, local commit or deployment. The owner retains the license decision.
