# PeerFlow — Complete Product and Engineering Blueprint

**Tagline:** Connect. Share. Stream.  
**Project type:** Browser-based cross-device utility platform  
**Target:** A public HTTPS website, usable from MacBook M1, Windows, Linux, Android and iPhone without installing an app.  
**Status:** Final three-phase implementation plan; no feature or benchmark in this document has been verified yet.

This document replaces the earlier AirDropX desktop concept. Do not use Electron, DMG, native installer, a mandatory local server, or cloud file storage.

## 1. Product vision and real-world problem

People often need to move photos, movies, PDFs, project builds, links and text between devices. Cable transfers and cloud uploads add friction. PeerFlow uses temporary browser-to-browser sessions to connect devices, then sends content through encrypted WebRTC channels. The signaling server assists connection setup but is not a file host.

The product is more than a file transfer site: it is a temporary cross-device workspace with a shared file basket, text/clipboard sharing, media streaming, private group rooms and transfer analytics.

### Non-negotiable expectations
- No account, installation, receiver app, or user-side terminal command in the hosted version.
- QR code, six-digit pairing code and copyable link are three entry points to the same session.
- Both connected devices can send and receive without pairing again.
- File selection uses the browser's native picker or drag-and-drop; selecting a file does not upload it to the server.
- Target 2–5 GB original-file transfers on verified browsers, using bounded-memory reading and writing.
- No hidden relay or cloud-upload fallback; direct connection is the default.
- Make the UX premium, responsive, minimal, and easy to explain in an SDE interview.

### Honest connectivity promise
Hosted PeerFlow needs internet to load (unless previously cached) and reach signaling. A direct connection may use the local network, and might continue without internet if the path survives. Direct ICE connections can also travel across the internet; do not equate "direct" with "LAN". An optional TURN relay transports encrypted packets via a server and consumes bandwidth; label it and require explicit opt-in. No TURN means some networks cannot connect. Fully offline initial pairing from a public website is not guaranteed. A cached PWA does not solve the signaling problem by itself. Do not advertise guaranteed zero data usage, universal browser support or unlimited transfer size.

## 2. Complete feature scope and three-phase assignment

| Feature | Phase | Acceptance |
|---|---|---|
| Public responsive HTTPS website | 1 | Works without installation |
| QR, six-digit code, share link | 1 | All enter same room, host approves |
| Bidirectional file sharing | 1 | Both sides send in same connection |
| Multiple files / sequential queue | 1 | Each file accepted/rejected separately |
| Smart transfer engine | 1 | Bounded chunks, sender backpressure, receiver acknowledgments, honest progress |
| Large file incremental saving | 1 | Test actual Android and desktop; fail early on unsupported modes |
| Private sessions | 1 | Temporary invite, approval, optional PIN, revoke/leave, limits |
| Connection diagnostics | 1 | Direct/relay/unknown, connection errors and retry |
| Text/clipboard sharing | 2 | Explicit send/paste/copy, capped payload |
| Remote file basket | 2 | Advertise selected file metadata; on-demand approved transfer |
| Transfer analytics | 2 | Actual metrics, local metadata history, SHA-256 verification |
| Pause/resume within active session | 2 | Pause sender queue, resume from written offset |
| Checkpoint recovery after disconnect | 2 | Verified partial storage and file identity, not a fake restart |
| Group sharing rooms | 2 | Host + up to 3 guests initially; per-peer approval and queue |
| Stream without downloading | 2 | Supported video formats play before full file arrives |
| Transfer scheduling | 2 | Schedule while connected, visible, awake; no background guarantee |
| Optional offline-ready PWA | 2 | Cache application shell only, no mandatory install |

Phase 1 establishes the working core, Phase 2 adds the entire advanced feature set, and Phase 3 verifies and prepares the release. All original features are retained; only the development grouping changes. Optional TURN, PWA and fingerprint comparison remain optional as in the original specification. Advanced unsupported features should be disabled with a clear explanation rather than shown as working.

## 3. User journeys

### A. Mac to Android or iPhone
1. Open website, select a movie (file stays in memory as File reference on sender), choose Create room.
2. Receive live QR and optional six-digit code or link.
3. Phone scans using its native camera or opens site and enters code. Host accepts pending guest.
4. Browsers exchange SDP and ICE through signaling. Peer connection opens encrypted reliable data channels.
5. Sender offers file metadata. Receiver accepts and selects a supported save method. Neither bytes nor filename need to go to signaling server.
6. Sender streams slices; receiver writes incrementally, acknowledges committed-to-sink bytes, and displays progress.
7. Verify size and optional incremental SHA-256; finalize storage; if OPFS was used, offer a separate export step. Only report "saved to device" after the supported save operation succeeds.
8. Send another file or disconnect.

### B. Phone to Mac
Same room, reversed roles. Phone selects photos/videos using File API. Mac chooses save location. No new QR needed. Transfer one file at a time per peer initially (either direction) to avoid collisions, then support concurrent transfers only after tests.

### C. Pairing alternatives
- QR: encode a real HTTPS invite URL, not file bytes.
- Code: six random digits, including leading zeros, short-lived, rate-limited, always approval-gated.
- Link: copy a high-entropy invite URL; use URL fragment for secret (e.g. /join#invite=...), remove fragment from address bar after parsing, keep only in memory.
- Expired/revoked link/code cannot join; rotate invitations without dropping approved peers.

## 4. Technology stack

| Layer | Implementation |
|---|---|
| Frontend | React + TypeScript + Vite |
| UI | Tailwind CSS, Lucide icons, React Router |
| State | React context/reducers; hooks; separate engine state from rendering |
| Signaling | Node.js + Express + Socket.IO |
| P2P | Native RTCPeerConnection and RTCDataChannel |
| Network traversal | ICE, configurable STUN, optional TURN (coturn or authorized service) |
| File read | Browser File/Blob.slice().arrayBuffer() |
| File write | File System Access writable when supported; OPFS worker and export; capped small Blob fallback |
| QR | qrcode library |
| Runtime schemas | Zod shared across clients and backend |
| Integrity | Audited incremental SHA-256 library, worker |
| Storage | In-memory room registry; IndexedDB client-side metadata/checkpoints; OPFS partial files |
| Testing | Vitest, Supertest, socket.io-client, Playwright |
| CI | GitHub Actions |
| Deploy | Vercel frontend, Render Node web service backend |

Use compatible maintained dependency versions, an npm workspaces monorepo, one root lockfile and a documented supported Node LTS version (choose at build time). No MongoDB required for ephemeral rooms; Redis is a future scaling option, not a requirement. Do not add authentication, paid API, upload endpoint, server file buckets or unnecessary microservices.

## 5. System design

```
          HTTPS/WSS: room control, SDP, ICE
   Browser A <----> Signaling service <----> Browser B
       |                                         |
       +======= WebRTC DTLS/SCTP channels =======+
        File slices → bounded buffer → disk sink
        ACKs, offers, clipboard, basket, metrics
```

Control plane: room/session authorization, negotiation and peer discovery; server stores volatile connection metadata only.
Data plane: WebRTC peer-to-peer transport (TURN only if explicitly configured). Data are encrypted in transit; trusted signaling is essential to authenticate peers' connection descriptions. Do not claim protection against a compromised signaling server or a malicious approved peer. Optional Phase 2 fingerprint comparison/SAS can strengthen authentication if designed and tested.

## 6. Repository layout

```
PeerFlow/
  package.json                 # npm workspaces + scripts
  package-lock.json
  .gitignore
  .env.example
  .github/workflows/ci.yml
  README.md
  SECURITY.md
  PeerFlow_IMPLEMENTATION.md
  PeerFlow_CODEX_PROMPT.md
  PeerFlow_INTERVIEW_NOTES.md
  apps/
    web/
      package.json
      index.html
      vite.config.ts
      vercel.json
      src/
        main.tsx
        App.tsx
        styles.css
        pages/{Home,Join,Room,Settings,Help}.tsx
        components/{FilePicker,PairingPanel,PeerCard,TransferCard,FileBasket,ClipboardPanel,MediaPlayer,Analytics,ErrorState}.tsx
        hooks/{useRoom,useTransfer,useCapabilities}.ts
        rtc/{signaling,peerConnection,channelProtocol,iceDiagnostics}.ts
        transfer/{sender,receiver,flowControl,scheduler,hash,checkpoint}.ts
        storage/{sink,fsAccessSink,opfsSink,blobSink,history}.ts
        workers/{storage,hash}.worker.ts
        media/{segmentReader,mediaBuffer}.ts
        utils/{format,validation}.ts
    signaling/
      package.json
      src/{index,config,roomRegistry,rateLimiter,auth,events,health}.ts
  packages/
    protocol/
      package.json
      src/{types,schemas,constants,frames}.ts
  tests/
    unit/
    integration/
    e2e/
  docs/
    ARCHITECTURE.md
    PROTOCOL.md
    TESTING.md
    DEPLOYMENT.md
    TROUBLESHOOTING.md
    PROGRESS.md
```

Brace notation lists actual individual files. Implement modules when their phase requires them; don't leave empty placeholder modules or decorative dead buttons. Build protocol workspace before dependent packages; frontend Vite and server TypeScript production build must resolve shared workspace exports.

## 7. Signaling backend

### Data structures
Room: random id, host peer id, invite secret hash, unique six-digit code, invite expiry, optional salted PIN hash, pending guests, approved peers, room mode, last activity. Host membership/reconnect credentials are separate from invitation credentials. PendingGuest: request id, socket association, requested nickname, expiry. Pair: connection id, peer A/B, generation, state. Store no file contents, clipboard, hashes of personal files or filenames on server.

Use Node crypto.randomBytes (32 bytes) for capabilities, randomInt for codes, collision checks, scrypt or comparable PIN hashing. Default invite lifetime 10 min; idle room TTL 30 min, active lifetime bounded/configurable, approved peers can keep stable connection while invitation rotates. Limit total rooms, guests, pending joins, signaling payload sizes, per-IP and per-room attempts; tune based on load. Server clock authoritative for admissions; host UI can revoke the invitation or close room. No logs of secret tokens/SDP/address details.

### REST
- GET /healthz: service health, protocol version, no private details.
- GET /api/config: public feature flags/ICE configuration if needed; short-lived TURN credentials only for authorized peers from a protected route when TURN enabled. Never expose long-term secret.

### Socket.IO events
Every mutating event validates schema, socket membership and role; return a typed acknowledgment with either success or a safe error code.

| Client event | Action |
|---|---|
| room:create | Create room, host capability, QR URL/code |
| room:join | Join by token or code; optional PIN; create pending request |
| room:approve / room:reject | Host only, single-use pending request |
| room:rotate-invite | Host rotates admission capability |
| room:resume | Rebind authorized member using separate reconnect token |
| rtc:offer / rtc:answer / rtc:ice | Relay only between approved peers in exact connection generation |
| room:kick / room:close / room:leave | Restrict to appropriate role; notify peers |
| room:heartbeat | Refresh authorized presence within bounded lifetime |

Server emits room:join-request, room:joined, room:peers, rtc:* messages, room:closed, room:error. Scope all events to membership; never use user-supplied room ID as authorization. Handle disconnect/reconnect races, expiration with periodic cleanup, duplicate code collision, stale generations, server restarts. Use one server instance in MVP; horizontal scaling requires shared registry and Socket.IO adapter, distributed rate limiting and deployment design. Explicitly explain cold starts and state loss to user.

## 8. WebRTC connection management

- Create RTCPeerConnection after approval. Assign deterministic initiator per pair (host/lexical peer ID) to prevent offer glare; handle ICE candidates arriving before remoteDescription with queue. Negotiate protocol version and capabilities.
- Use configured STUN, direct-only with no TURN URLs by default. When direct fails, show hotspot/same accessible Wi-Fi troubleshooting. Optional relay requires user consent and authorized short-lived credentials; rebuild peer connection with separate generation.
- Use reliable ordered channels for control and binary file data. Separate media channel in Phase 2. Set binaryType=arraybuffer.
- Do not assume control/data ordering across channels. Start binary sending only after READY, validate transfer ID/offset, and wait until all expected bytes are received before processing FINISH.
- Use connectionState/iceConnectionState/data channel state, timers and abort signals. Handle failed/closed/disconnected without duplicating callbacks. If ICE restart is supported and signaling present, negotiate a fresh generation.
- Inspect selected ICE candidate pair using getStats and candidate types. Label direct, relay (or unknown); only call LAN if independently supported by available network evidence, otherwise avoid that claim. Poll at reasonable cadence; recheck on route changes.
- Closing a peer or room aborts active jobs, removes event handlers and releases resources. Signaling disconnect does not automatically mean P2P failed.

## 9. Smart Transfer Engine: core engineering feature

### Protocol
Define versioned shared schemas for HELLO, FILE_OFFER, ACCEPT, REJECT, READY, ACK, PAUSE, RESUME, CANCEL, FINISH, COMPLETE and ERROR. Use unique transfer ID, file metadata (safe filename, byte size, media type, optional lastModified), bounded messages, monotonically increasing byte offsets and session-bound transfers. Use binary frame with magic/version, transfer ID and safe integer offset (64-bit encoding or equivalent; reject > Number.MAX_SAFE_INTEGER), length and payload. No binary data via Socket.IO.

### Sender algorithm
1. Retain selected File object, size and optional identity. Offer metadata to peer.
2. Wait for explicit ACCEPT and receiver READY with selected sink, allowed size, offset and capabilities.
3. Read e.g. 16–32 KiB chunks from Blob.slice, clamp entire framed message to negotiated SCTP maxMessageSize (fallback conservative limit when missing); do not read entire file or base64 encode.
4. Bound RTCDataChannel.bufferedAmount (initial high water 1 MiB, low water 256 KiB); await bufferedamountlow or close/cancel/timeout. Check race between subscribing and threshold.
5. Independently bound bytes sent minus receiver acknowledgment (e.g. 2 MiB sliding window). This protects receiver disk writer even when network is fast. ACK only monotonic valid offsets. Never queue unbounded reads/writes in promises.
6. Send chunks serially; pause stops scheduling new chunks; cancel closes transfer and releases timers/read references. When all bytes sent, wait for written ACK at expected size and send FINISH/digest.
7. Mark completed only on receiver COMPLETE after writer finalized, size/hash validation and truthful sink state. Distinguish network transfer completion, local staging, export complete.

### Receiver algorithm
- Validate accepted ID, frame type, exact next expected offset, declared size, frame length and quota before processing.
- Serialize writes through bounded queue; stop/fail peer that exceeds protocol limits. Advance ACK after writer accepts chunk, not on receipt. ACK batching by bytes/time; send final ACK immediately at end.
- Track written offset, hash incrementally (worker), reject truncation/excess/mismatch. Acknowledge COMPLETE only after close/commit and verified length/hash when enabled.
- On cancel, abort writer, clean owned staging files or retain explicitly approved checkpoint. Time out stalled transfers. Support zero-byte files and duplicate filenames safely.

### Progress and adaptation
Transfer speed = acknowledged byte delta / monotonic time delta; use rolling average. ETA = remaining bytes / smoothed speed, omit when unknown. Throttle UI to ~4 Hz. Display queue/connecting/transferring/paused/verifying/saving/staged/complete/failed/cancelled statuses. Tune chunk size/window within safe capped limits based on measured ACK throughput and receiver queue pressure (adaptive tuning in Phase 2, bounded fixed settings in Phase 1). Do not change frame size beyond negotiated maximum. Track actual memory and throughput before claiming optimization.

### Storage adapters (critical for mobile)
Implement and probe actual capabilities before accepting a large offer.
- **Direct save:** If showSaveFilePicker and writable are available in secure context, call picker from user's Accept & save gesture, then write incrementally and close. Permission denial/cancellation handled. Multi-file offers may need per-file gestures.
- **OPFS staging:** Use navigator.storage.getDirectory() and a worker with supported writer API (e.g. sync access handle) for chunked writes. Estimate quota with safety margin; quota/free space estimates are not guarantees; handle errors. Store only app-owned random paths, not user filename as path. After staging, expose explicit Export/Save action: try disk picker if supported, or browser-supported download via OPFS File reference/object URL, or supported file sharing API only with user gesture and verified size limits. Never use arrayBuffer or new Blob of full multi-GB file to export. Demonstrate successful export on target phone; some browsers may not reliably export huge files. Explain temporary private browser storage and potentially doubled storage needed. Staged != saved to Downloads. Clean after confirmed export or explicit discard; avoid deleting before user can save.
- **Small fallback:** Aggregate only capped small files (default 32 MiB absolute; lower if device constraints). Use Blob + object URL download with safe delayed revocation. No unbounded memory fallback.
- If no suitable sink or quota is insufficient, refuse before sending with specific steps. Do not pretend all Safari/Android browsers support 2 GB. Detect capability and actual errors, not just user-agent strings.
- Privacy: temporary staged files stay on receiver device; local history opt-in or metadata only, clear/delete controls, bounded retention, clean stale partials. Never store file content on signaling server or cache it in service worker.

## 10. Additional features

### Clipboard/text sharing (Phase 2)
Provide paste/manual text field and explicit Send. Optional Read Clipboard button only on user action with permissions; fall back to paste. Receiver preview as plain text and explicit Copy. Limit UTF-8 payload (e.g. 64 KiB). Never automatically monitor system clipboard in background, copy silently, expose OTPs/passwords, render arbitrary HTML or auto-open links. Do not retain text content by default. A clipboard panel should be fully bidirectional over existing peer connection.

### Remote file basket (Phase 2)
Each peer explicitly publishes selected File references and minimal metadata to approved peers. Never scan folders or list private paths. Peers can request individual files; owner approves (or chooses explicit per-basket share permission), then normal transfer flow. Withdraw item, expiration and sender offline state. No remote arbitrary file path API. On refresh file handles may be lost: prompt reselection.

### Integrity and recovery (Phase 2)
Incremental SHA-256 on both ends using audited library; avoid SubtleCrypto.digest on entire multi-GB input. Hash result can verify corruption but not trustworthiness of sender. Active-session pause/resume uses acknowledged offset. Reconnect recovery requires retained OPFS partial file, explicit opt-in and expiry, checkpoint (transfer id, file id/fingerprint, expected size, committed offset, receiver peer), and source reselection if needed. Verify prefix/full source identity; recompute hash from disk or verified chunk hashes. Resume only at validated committed offset; otherwise restart. Do not claim cross-refresh recovery if it needs retained in-memory file. Document exactly supported scenarios.

### Group rooms (Phase 2)
Start with host and <=3 guests. Host-mediated admission, approved pair-specific PeerConnections (small mesh), no server file replication. One-to-many sharing sends a separate stream per recipient; bandwidth cost grows with recipient count. Queue fan-out with bounded concurrency (e.g. 2 active per sender, global memory budget), each peer independently accepts/rejects, displays progress, cancels. Host close/kick notifications instruct clients to close connections; cannot remotely erase already received content or control malicious peers. Test simultaneous joins, group leave and partial failure. No unrestricted internet relay.

### Media stream without full download (Phase 2)
Sender explicitly selects supported video; receiver accepts play request. Start with verified fragmented MP4 (H.264/AAC where supported) or a documented supported WebM segment format. Detect codecs/container, use bounded parser/remuxer (worker, audit license and memory); send initialization segment then playable segments via dedicated channel, not arbitrary MP4 slices appended to MSE. Receiver uses MediaSource/SourceBuffer where available; append sequentially after updateend, buffer target e.g. 15–30 seconds, evict old buffered ranges, send buffer credits and handle quota errors. Segment/frame size and assembly bounded, no full file memory. Playback controls play/pause/stop; seek only for supported indexed segments. No DRM bypass, no arbitrary codec guarantee, no automatic transcoding. For incompatible file or browser, offer ordinary file transfer; if remux isn't implemented, clearly label only supported pre-fragmented fixtures. No autoplay without gesture when browser requires it. Media bytes never go via signaling backend.

### Scheduled transfers (Phase 2)
Queue selected file references for a local scheduled start, only when same room remains approved, peer is ready and browser active. Receiver still accepts. On missed deadline due to suspension, prompt user after resume; no background guarantees. No service-worker WebRTC promise. Keep queue visible and cancellable.

### Analytics (Phase 2)
Live acknowledged throughput, elapsed duration, bytes, estimated remaining, selected connection mode, queue size and retry counts. Graph sampled actual values only. Client local metadata history limited by age/count; optional export JSON/CSV; no secret/clipboard contents. Save actual benchmark results in docs and never present mock values as measured.

## 11. Security and privacy checklist

- HTTPS/WSS in production; validate allowed Origin for Socket.IO handshakes (including WebSocket transport), strict CORS, CSP with exact connect origins, no external secrets.
- High-entropy invitation and separate per-member reconnect token. Six-digit code is low entropy; rate limit attempts, require approval, optional PIN, expire and rotate. Pending guest sees no content until accepted.
- Rate limits on creation/join/PIN/signals; cap pending queues/room counts/peer count/metadata sizes; schema validation for every server and peer message.
- Sanitize display and suggested filenames; no arbitrary HTML, no path traversal or executing received file. User chooses to open received files; warn unfamiliar files can be unsafe.
- Do not log credentials, SDP/ICE addresses, filenames or contents. No analytics service. No sensitive query parameters. UI clear status and disconnect.
- Signaling trusted for connection setup; WebRTC DTLS encrypts transport, not proof of end-user identity. TURN, if enabled, relays encrypted data but observes traffic metadata. Do not label "zero server traffic" if signaling/relay used.
- Public site is abuse-sensitive. No open TURN proxy, public room listing, unbounded resource allocation or automated firewall changes.
- No unauthorized copies of protected media; transfer files the user has permission to share.

## 12. UI and design system

Use a distinctive premium product interface: neutral charcoal/off-white palette, indigo/teal accent, thin borders, good contrast, responsive native-like typography, minimal animation. Avoid fake badges, decorative numbers, marketing filler and intrusive dashboards. Use original logo (connected nodes/flow), Lucide icons and real file type labels.

Home: compact header/logo/theme; primary Create room and Join room; drop zone, selected file list; pairing tabs QR / Code / Link; small contextual network/privacy note. 
Room: connection bar (peer name, actual status, leave); main tabs Transfer, Basket, Clipboard, Stream, Analytics; queue and incoming accept/reject; action buttons must work. Group mode adds participant list and target selector.
Mobile: single-column layout, thumb-friendly buttons, no horizontal overflow; bottom navigation where useful; accept/save prompt, clear staged/export status and troubleshooting.
Settings/Help: theme, optional PIN, session expiry, direct-only preference, storage capabilities, clear history, troubleshooting, privacy.
Use empty/loading/expired/unsupported/no-network/error states; keyboard navigation, visible focus, accessible names and reduced motion. Support QR URL manual copy even if camera scanning fails. Do not require camera permission to generate QR.

## 13. Three-phase implementation plan and exit gates

Execute the three phases continuously in one Codex workflow, with internal checkpoints rather than eight separate handoffs. Do not wait for user approval between phases unless a necessary permission, product decision, credential, or genuine blocker requires it. Keep tests and actual progress evidence at each checkpoint. No feature reduction and no shortcuts around security or reliable storage.

### Phase 1 — Core Platform (working browser-to-browser file transfer)
- Scaffold npm workspaces, React/Vite UI, Node/Express/Socket.IO signaling, shared protocol, responsive design and local scripts.
- First, prove a minimal real WebRTC exchange and probe Android/desktop large-file storage and export. Do not defer the critical mobile storage risk until the end.
- Implement rooms, three pairing methods, approval, PIN, expiration, membership, reconnect, rate limits and direct/relay/unknown diagnostics.
- Implement both directions, drag/drop, native file selection, multiple-file queue and per-file acceptance, safe binary frames, bounded File.slice reads, sender buffer limits and receiver writer credits.
- Implement direct writable/OPFS/strictly capped Blob adapters, real progress, speed, ETA, cancellation and truthful staging/export state.
- Gate: all three pairing routes work; negative auth tests pass; actual bidirectional transfer bytes match; bounded buffers and errors tested; 2 GB Mac-to-Android save verified on a physical phone or explicitly flagged unverified if no device is available. Record actual memory and storage limits.

### Phase 2 — Advanced Cross-Device Features (complete product scope)
- Explicit clipboard/text sharing and temporary remote file basket.
- Adaptive transfer tuning within bounded protocol limits, incremental SHA-256, real analytics and local metadata history.
- Active-session pause/resume and verified checkpoint recovery after disconnect; handle reselect/restart safely.
- Bounded group rooms, per-peer acceptance, individual cancel, queue scheduling and fan-out memory budgets.
- Supported-format media streaming with segment/codec negotiation, bounded MSE buffering and ordinary-transfer fallback.
- Scheduled transfers in active connected browsers; optional cached PWA shell, optional consented TURN and optional verified fingerprint/SAS if warranted and supported.
- Gate: feature tests for each module, queue/credits and multi-peer concurrency, checkpoint validation, media playback before full transfer, unsupported format fallback, explicit clipboard actions, actual analytics and truthful schedule behavior. Keep Phase 1 regression tests green.

### Phase 3 — Production Release (polish, validate and deploy-ready)
- Finish UI, accessibility, responsive behavior, privacy and failure states; run security review and fix remaining issues.
- Run full lint/typecheck/unit/integration/real WebRTC e2e/build; document physical Mac M1 ↔ Android and other available browser tests, multi-GB benchmark results or explicit unverified status.
- Verify deployment configuration and SPA deep links, health, allowed origins, free-tier signaling restart handling. Complete README, SECURITY, architecture, protocol, testing, troubleshooting, GitHub Actions and Vercel/Render setup.
- Gate: complete working source and lockfile, actual test results, no fake buttons or invented metrics; production build passes or exact remaining blocker reported; physical device and deployed URL checks recorded if available. Publish only with owner authorization.

Suggested planning estimates: Phase 1 around 1–2 days, Phase 2 around 2–4 days, Phase 3 around 1–2 days. These are illustrative estimates, not commitments; multi-GB browser export, WebRTC networking and supported media playback may take longer.

After each major phase (and meaningful internal checkpoint), run relevant checks and update docs/PROGRESS.md with status, decisions, test outcomes, open issues, and exact next task. Continue automatically when feasible. Do not advance by hiding failures. If large-file mobile export is blocked, investigate supported alternatives within browser-only constraints; retain truthful capable-device support, ask before changing architecture to installer or cloud upload, and mark mobile gate unmet. Continue independent work where possible.

## 14. Testing and benchmarks

Unit: safe schemas/frames, offset/size bounds, code collisions, expiry, authorization, scheduler, ACK windows, filename, hash, sink state, ETA, capability flags.
Integration: multiple real Socket.IO clients; room create/join by code/token, PIN/approval, unauthorized routing, spoofed sender, expired invitation, rate limits, reconnect generation, revoke, cleanup, malformed messages, heartbeat and server restart.
Browser e2e: two independent browser contexts using real WebRTC, pair via QR/link/code, transfer synthetic bytes in both directions, zero-byte and multiple files, cancel, reject, pause, malformed data, persistence and storage failure. Avoid mocked transport for core end-to-end assertion. Playwright mobile emulation is not physical phone verification.
Physical device matrix:
- Mac M1 Chrome ↔ Android Chrome on same Wi-Fi and hotspot; then Safari/iPhone where available, Windows/Firefox/Chrome as available.
- 1 MiB, 100 MiB, 1 GiB, 2 GiB, 5 GiB only where sink/quota supports it; hash compare original/export, test Unicode filenames, denied permission, low quota, cancel and disconnect.
- Test connection with internet available, then disable WAN/mobile data without severing LAN; record whether established transfer survives. Test client isolation/failure and optional relay separately.
- Measure browser tab/worker memory baseline and peak, ACK throughput, elapsed, file size, sink type, browser version, network path, hardware. Target bounded application memory independent of file size; measure rather than promising a fixed MB ceiling.
- Group: individual accept/reject/leave, queue limits; media: supported fixture starts before full transfer, buffer cap, unsupported codec fallback.
- Generated synthetic fixtures only; do not commit multi-GB test files. Document measurement methodology and real results, including failed/unverified scenarios.

## 15. Local development and deployment

Root npm scripts must support:
```bash
npm ci
npm run dev         # both web and signaling
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run test:e2e
npm run build
```
Before lockfile exists, npm install once. Use local dev URLs such as localhost:5173 and localhost:3001, document actual ports. For phone testing, use deployed HTTPS or a properly trusted local HTTPS configuration. Plain LAN HTTP may lack required secure-context storage APIs; don't bypass browser security. Configure allowed dev origins deliberately.

Environment examples (actual names must match code):
- Web: VITE_SIGNALING_URL (public HTTPS backend URL).
- Server: PORT (provided by hosting), ALLOWED_ORIGINS (exact web frontend origin, comma separated), PUBLIC_WEB_URL, ROOM_TTL_MS, INVITE_TTL_MS, MAX_ROOMS; optional STUN URL config.
- TURN only if explicitly enabled: private server credential config, scoped temporary credentials from backend; never VITE_ private keys.
- .env.example placeholders; .env ignored. Frontend VITE_* values are public.

Deploy from ONE GitHub monorepo, two services.
1. Build locally and test. Commit clean repo, lockfile, config, docs.
2. Create Render Web Service linked to repo root. Build command e.g. npm ci && npm run build:signaling (must build protocol too). Start command npm run start:signaling. Bind 0.0.0.0 and process.env.PORT, health /healthz. Set temporary exact development/preview origins only as needed, then production URL. No persistent disk needed. Free service can sleep/restart and lose rooms; show connecting/retry and document plan limits. Verify HTTPS health endpoint.
3. Import same repo on Vercel. Configure root/build so npm workspace root lockfile and packages/protocol resolve; simplest use repo root, Vite preset, build npm run build:web, output apps/web/dist, install npm ci. Put applicable vercel.json at configured project root (if using repo root, place there, not only apps/web). Set VITE_SIGNALING_URL to Render HTTPS URL. Configure SPA rewrite for deep join links while preserving real static assets. Verify direct navigation and refresh /join.
4. Set ALLOWED_ORIGINS and PUBLIC_WEB_URL to actual Vercel origin on Render; redeploy. Test WebSocket connection, QR link and Android on real network. Preview origins deliberately allowlist only controlled deployments.
5. GitHub Actions on pull request/push: npm ci, lint, typecheck, tests and build; install Playwright browsers for e2e; publish test reports as CI artifacts if appropriate. GitHub Release/tag v1.0.0 only after verified acceptance. No DMG/installer. No public deploy or repository push by Codex without owner's explicit authorization.

## 16. Documentation and interview readiness

README: product problem, live links only when real, demo GIF/screenshots only from working app, features with supported browser limits, architecture diagram, setup/test/deploy commands, privacy, troubleshooting, local-only vs relay distinction and known limitations. SECURITY.md responsible disclosure. Record implementation choices and test logs in docs. License selection requires owner decision (MIT suggested). Repository name PeerFlow; independent identity, name availability/trademark not verified.

Final handoff: complete source/lockfile, exact commands, test results, real deployment links if actually deployed, verified browser matrix, benchmark evidence, deferred work, manual test checklist. No fake UI functions, claims, screenshots or benchmarks. PeerFlow_INTERVIEW_NOTES.md is a short study sheet describing architecture and tradeoffs; update after coding to match what was implemented.

## 17. Official technical references (verify during implementation)

- WebRTC peer connection and signaling: https://webrtc.org/getting-started/peer-connections
- WebRTC data channel buffering and encryption: https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Using_data_channels
- User-visible save picker (limited availability): https://developer.mozilla.org/en-US/docs/Web/API/Window/showSaveFilePicker
- OPFS, quota and private storage: https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system
- MSE codec/format support: https://developer.mozilla.org/en-US/docs/Web/API/MediaSource/isTypeSupported_static
- Render web service setup: https://render.com/docs/web-services
- Render free plan constraints: https://render.com/docs/free
- Vercel Vite and SPA routing: https://vercel.com/docs/frameworks/frontend/vite

## 18. Codex entry point

Read this document fully, then use PeerFlow_CODEX_PROMPT.md as the master instruction. Work continuously through Phases 1–3, prioritize the core platform and report real gates. Do not substitute a desktop installer or server-hosted file transfer. Do not stop at a prototype. If truly blocked by real browser capability, preserve the working parts and document the exact limitation.
