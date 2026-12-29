# PeerFlow

**Connect. Share. Stream.** Move files and plain text between approved browsers without signing in, installing a client, or uploading content to a file server. The signaling service helps browsers find each other. Each pair establishes its own encrypted WebRTC channels.

![PeerFlow home screen from the Chrome test run](docs/home.png)

## Run on a Mac

Use Node 24 LTS. Local checks used Node 24.24.0 and npm 11.21.3. From the repository root, run the following commands.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173) in two separate Chrome windows or profiles. [Signaling health](http://localhost:3001/healthz) should return a version and an OK flag. Stop both servers with Control-C. Restart development after editing the signaling service or shared package. No environment file is needed for localhost. For other origins, copy .env.example to .env and follow [deployment](docs/DEPLOYMENT.md).

1. Optionally select files first. Create a room with a recognizable name and optional numeric PIN.
2. Use the Link tab to copy the invite or enter the six-digit Code in Join room. On trusted HTTPS, a phone can also scan the QR. A phone cannot reach your Mac via the phone’s localhost.
3. Verify the guest name on the host and approve. The first approved peer receives the initial file offers. In a group, select a target or All devices for subsequent sends.
4. Accept or decline each file independently. Both sides can send. Check the receiver’s save state before closing a tab.
5. Leave or close the room. Use Settings to export and discard temporary downloads and clear history.

## Capabilities and limits

| Area | Behavior |
| --- | --- |
| Transfers | Native picker and drop, sequential queues per peer, rolling write speed, ETA, cancel, pause and incremental SHA-256. Two outbound jobs maximum. |
| Direct save | Requires a secure browser with a writable file picker. Each offer gets its own gesture. The writer closes and size is checked before Saved. |
| Private staging | Worker-based Origin Private File System (OPFS). Export with Download or Save as. Temporary space and export space may both be needed. Check the actual download before discard. |
| Small downloads | Up to 32 MiB in memory across outstanding small jobs. Export before leaving the page. |
| Recovery | With partial retention enabled, Retry can re-offer a disconnected staged transfer within ten minutes in the same room. Both sides verify the existing prefix. Reselect after refreshing the sender. |
| Group | Host plus up to three guests. Approved peers form a mesh. Each recipient consumes separate bandwidth and chooses whether to accept. |
| Basket and clipboard | Publish specific files for ten minutes, approve requests, then use ordinary file acceptance. Send or copy plain text explicitly. Up to 64 KiB subject to encoded message and SCTP limits. |
| Stream | Preview supported, finite, VP8 video-only WebM in a compatible MediaSource browser. Other files use Transfer. No transcoding. |
| Schedule | Select the local start time before choosing files. Keep the tab visible, awake and connected. Missed starts require confirmation. |
| Analytics | Live samples and local metadata for up to 50 transfers over seven days. Clear in Settings. No third-party analytics. |

**Verification scope.** Local runs on one M1 MacBook Air with Chrome 159 verified synthetic 2 GiB and 5 GiB transfers and matching exported SHA-256 values. An isolated browsing context also failed a large write despite reporting enough space. Physical Android, iPhone, other browser families and public hosting remain unverified. See [testing and measurements](docs/TESTING.md).

## How it fits together

```text
       Web client A  ←—— HTTPS / WSS ——→  Signaling  ←—— HTTPS / WSS ——→  Web client B
             ╰—————————— WebRTC control, files and video between browsers ——————————╯
```

Direct means no TURN relay. Traffic may cross the internet. Both clients need to reach signaling for admission and renegotiation. The default uses host candidates. Configure an authorized STUN service for more network paths. Some networks still block peer connections. This version has no TURN relay, offline shell or independent fingerprint comparison.

| Path | Contents |
| --- | --- |
| apps/web | React, Vite, Tailwind, Router, Lucide, WebRTC, file and media workers |
| apps/signaling | Express, Socket.IO, in-memory room authorization and rate limits |
| packages/protocol | Shared Zod schemas, protocol constants and frame encoding |
| tests | Unit, Socket.IO, Playwright, production smoke and opt-in disk benchmark |
| docs | [Architecture](docs/ARCHITECTURE.md), [wire format](docs/PROTOCOL.md), [troubleshooting](docs/TROUBLESHOOTING.md), [progress](docs/PROGRESS.md) |

## Validate locally

```sh
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run test:e2e
npm run build
npm run test:production
```

Stop the dev servers before running browser checks. The macOS default uses installed Google Chrome. Other systems use `npx playwright install --with-deps chromium`. The benchmark is opt-in and writes large temporary files. See [testing](docs/TESTING.md).

Read [security and disclosure](SECURITY.md) before operating a public service. The [Render and Vercel guide](docs/DEPLOYMENT.md) covers release preparation. No public URL or release is asserted here. License selection and name clearance remain with the owner.
