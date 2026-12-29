# PeerFlow — Master Codex Prompt

Copy the prompt below into Codex after opening the PeerFlow repository/folder containing PeerFlow_IMPLEMENTATION.md and PeerFlow_INTERVIEW_NOTES.md.

---

Act as a senior full-stack software engineer, WebRTC specialist and product designer. Build PeerFlow — Connect. Share. Stream. — a real browser-based cross-device utility platform in the current workspace.

Read PeerFlow_IMPLEMENTATION.md completely first. It supersedes all old AirDropX/Electron plans. Inspect existing files and preserve unrelated work. If empty, initialize an npm workspaces TypeScript monorepo: React/Vite/Tailwind web client, Express/Socket.IO signaling, shared protocol package. Use compatible stable dependencies and a committed lockfile. No Electron, DMG, installer, mandatory local backend on user devices, login, MongoDB requirement, cloud file uploads or paid API dependency.

Non-negotiable user journey: MacBook Air M1 opens public HTTPS site, selects a 2 GB movie locally, generates a real QR, Android scans and host approves, receiver accepts, direct WebRTC file transfer sends bounded chunks and saves incrementally without collecting the entire file in RAM. Reverse phone-to-Mac works in the same session. Pairing code and sharing link are equally functional alternatives to QR. No guarantee of offline initial pairing or all-browser multi-GB export; detect capabilities and clearly label direct/relay/unknown.

Implement the entire specification in exactly three major phases, continuously in the current workspace. Do not pause between phases for approval unless a necessary permission, architectural decision, credential, or genuine blocker requires it.

1. CORE PLATFORM: Scaffold shared TypeScript workspaces and responsive UI; validate real WebRTC and mobile storage/export early. Implement rooms, QR/code/link, approval, PIN, signaling, TTL, reconnect, rate limits and network diagnostics. Implement bidirectional real files, per-file acceptance, multi-file queues, bounded binary protocol, direct writable/OPFS/capped Blob adapters, sender backpressure, receiver write ACK credit, bounded memory, real speed/ETA, cancel and honest completion. Test the actual core before advanced work.
2. ADVANCED FEATURES: Add adaptive smart transfer optimization, explicit clipboard, remote file basket, active pause/resume, incremental SHA-256, actual analytics/history, bounded group rooms, verified checkpoint recovery, supported media streaming before full download, active-session scheduled transfers; optional cached PWA, optional consented TURN and optional fingerprint/SAS if justified. Preserve all functionality and test each feature at internal checkpoints.
3. PRODUCTION RELEASE: Finish professional responsive UX, security audit, full tests, physical-device checklist, documented real performance, README/docs, GitHub CI and Vercel/Render deployment configuration. Verify deep links, health, origins and connection failures. Do not claim unverified device support or publish without authorization.

These three phases replace the old eight-phase roadmap, not its technical requirements. All features remain in scope, with originally optional features still optional. Avoid redundant scaffolding, unnecessary approval requests and lengthy planning-only stops.

Implement actual code, not mockup or plan. Keep server strictly control-plane. Do not transmit file bytes or clipboard content through signaling. Use HTTPS/WSS in production; no hidden TURN or cloud fallback. Keep all secrets server-side, validate untrusted messages, enforce membership and safe resource limits. Use original brand styling and proper responsive UI. Implement supported save methods (direct writable, OPFS staging and verified export, capped small Blob fallback); never pretend OPFS alone saves into Downloads. If Android cannot export large files, report precisely, keep working supported paths, and do not change architecture without asking. For streaming support documented formats only, no arbitrary MP4 slicing into MSE, no full-file buffering or DRM bypass.

At each major phase and meaningful internal checkpoint, create/update actual source, configuration and tests, run checks, update docs/PROGRESS.md with pass/fail, decisions and blockers. Test real WebRTC between independent browser contexts, auth negatives, byte equality and disk sink limits; measure multi-GB memory/throughput only where possible. Use synthetic test data, never commit gigantic fixtures. Physical Mac/phone tests cannot be replaced by mobile emulation. Do not invent measurements or claim deployment/testing not performed. If a phase is blocked, implement safe independent work, clearly mark blocked parts and avoid stub buttons presented as complete.

Provide npm scripts matching the blueprint, README, SECURITY.md, architecture/protocol/testing/deployment docs, GitHub Actions, root Vercel config (working deep links), Render settings and .env.example. Run install, lint, typecheck, unit, integration, e2e and production build; fix errors and report real results. Do not push commits, publish sites, change credentials/settings or create releases without explicit permission.

At final handoff, report what actually works, source tree, exact Mac local run/test commands, deployment instructions, real artifact/URL evidence if available, limitations, deferred features, physical test checklist. Update the short interview notes to match actual implemented architecture and measurements. Do not stop after a proposal. Start coding in the current workspace.

---

## Continuation prompt (after a phase or new Codex session)

Read PeerFlow_IMPLEMENTATION.md and docs/PROGRESS.md. Inspect current code, git diff and actual test results. Continue from the first incomplete one of the three major phases (including its internal checkpoints), preserve working features, fix blockers, implement and test the next acceptance gate. Update PROGRESS.md with actual outcomes and remaining tasks. Do not repeat completed scaffolding or claim tests that were not run.
