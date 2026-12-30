# PeerFlow

**Connect. Share. Stream.**

A browser-based, peer-to-peer platform for sharing files, clipboard content and media across devices without installing an application.

[**Live Demo**](https://peerflow-app.vercel.app/) · [Signaling API Health](https://peerflow-signaling.onrender.com/healthz) · [Architecture](docs/ARCHITECTURE.md)

![PeerFlow interface](docs/home.png)

## The problem

Sharing a file between a laptop and a phone should be simple. In practice, it often means finding a USB cable, uploading to a cloud drive, sending an attachment to yourself, or installing a device-specific application. Large videos make the upload-and-download approach especially inconvenient.

PeerFlow provides a browser-first alternative. Open the website on two devices, connect using a QR code, a room code or an invite link, and share directly over an encrypted WebRTC connection when the network allows it. The signaling server coordinates the connection rather than storing or relaying the file payload.

## How to use

1. Open [PeerFlow](https://peerflow-app.vercel.app/) on your laptop or phone.
2. Select a file, or create a room first.
3. Scan the room QR code from another device, enter the six-digit room code, or open the invite link.
4. Approve the joining device and accept the incoming file.
5. Track the progress and save the received file.

Either device can act as sender or receiver after pairing. Connecting to a room requires internet access in the hosted version; the peer-to-peer data path can use the local network.

## Features

| Feature | Description |
| --- | --- |
| Cross-device file sharing | Send photos, PDFs, videos and other files between supported desktop and mobile browsers. |
| Three pairing methods | QR code, six-digit room code and shareable invite link. |
| Bidirectional transfer | Send and receive files within the same connected session. |
| Large-file transfer | Chunked transfers, flow control and storage-aware receiving to avoid keeping an entire large file in memory where supported. |
| Transfer controls | Progress, speed, estimated time remaining, pause, resume and cancellation. |
| Transfer recovery | Checkpoints and reconnect handling for supported recovery scenarios. |
| File Basket | Organize and exchange files in a connected workspace. |
| Shared Clipboard | Exchange text, links and snippets without sending a separate file. |
| Media streaming | Stream supported media between connected peers without first requiring a complete file download. |
| Group rooms | Invite up to three guests to a host-managed room. |
| Scheduled transfers | Queue transfers for a selected time within an active session. |
| Transfer analytics | Inspect transfer activity and performance metrics. |
| Private rooms | Optional PIN, join approval, expiring invitations, invite rotation and revocation. |
| Responsive interface | Browser-first design with light and dark themes. |

## System architecture

```mermaid
flowchart LR
    H["Host browser"]
    G["Guest browser"]
    S["Node.js signaling server<br/>Render"]
    W["React web app<br/>Vercel"]
    W --> H
    W --> G
    H <-->|"Socket.IO: room events, SDP, ICE"| S
    G <-->|"Socket.IO: room events, SDP, ICE"| S
    H <-->|"Encrypted WebRTC data channel"| G
```

The architecture separates the **control plane** from the **data plane**.

- **Control plane:** The signaling service manages ephemeral rooms, approvals, connection negotiation and reconnection authorization.
- **Data plane:** WebRTC data channels carry file chunks and supported peer-to-peer workspace messages directly between browsers.
- **Transfer engine:** Chunking, backpressure, checkpoints and integrity checks coordinate delivery and recovery.
- **Receiver storage:** Browser storage adapters choose supported receiving strategies, including OPFS, File System Access and a Blob fallback.
- **Client processing:** Web Workers handle supported hashing, storage and media-processing tasks off the main UI thread.

The QR code contains invitation information, not file contents. It lets a second device join the same room and negotiate a peer connection.

See [architecture](docs/ARCHITECTURE.md) and [protocol](docs/PROTOCOL.md) for deeper technical details.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Signaling backend | Node.js, TypeScript, Socket.IO |
| Peer communication | WebRTC, RTCDataChannel, ICE, optional STUN |
| Browser storage | OPFS, File System Access API, IndexedDB, Blob fallback |
| Integrity and background processing | SHA-256, Web Workers |
| Shared protocol | TypeScript schemas, typed messages and binary frames |
| Build and package management | npm workspaces |
| Testing | Vitest, Playwright, ESLint, TypeScript |
| Deployment and CI | Vercel, Render, GitHub Actions |

## Security and privacy

- WebRTC encrypts the peer transport.
- The host approves joining devices; an optional room PIN provides an additional access check.
- Invitations expire and can be rotated or revoked.
- Signaling uses origin restrictions, room limits and rate limiting.
- The signaling server does not persist transferred file payloads.
- Integrity checks help detect incomplete or corrupted transfers.

See [SECURITY.md](SECURITY.md) for the project's security model. Only accept invitations and files from devices you trust.

## Project structure

```text
PeerFlow/
├── apps/
│   ├── web/              # UI, WebRTC, transfers, storage and media
│   └── signaling/        # Rooms, authentication and connection negotiation
├── packages/
│   └── protocol/         # Shared schemas, types and protocol frames
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   └── production/
├── docs/                 # Architecture, deployment and testing guides
├── .github/workflows/    # Continuous integration
├── .env.example
├── package.json
├── render.yaml
└── vercel.json
```

## Run locally

Prerequisites: Node.js 24, npm and a modern browser.

```bash
git clone https://github.com/ShivangChauhan055-png/PeerFlow.git
cd PeerFlow
npm ci
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. The signaling service runs locally on port `3001` by default.

For testing on a physical phone, use the deployed HTTPS site or configure a trusted HTTPS development setup. A plain HTTP LAN address is not equivalent to localhost for secure browser APIs.

## Environment configuration

Key settings from `.env.example`:

| Variable | Purpose |
| --- | --- |
| `VITE_SIGNALING_URL` | Frontend URL of the signaling service. |
| `PUBLIC_WEB_URL` | Public frontend origin used for invitations. |
| `ALLOWED_ORIGINS` | Allowed frontend origins for the signaling service. |
| `PORT` | Local signaling port; the hosting platform can supply it in production. |
| `STUN_URLS` | Optional authorized STUN server addresses. |
| `NODE_ENV` | Runtime environment. |

See [deployment instructions](docs/DEPLOYMENT.md) for production settings.

## Testing and validation

```bash
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run build
npm run test:e2e
```

Verified during development and the initial deployment:

| Check | Result |
| --- | --- |
| ESLint and TypeScript checks | Passed |
| Unit tests | 10/10 passed |
| Signaling integration tests | 8/8 passed |
| Production build | Passed |
| GitHub pull request checks | Passed |
| QR pairing between MacBook and Android | Successful |
| MacBook-to-Android PDF transfer over the hosted application | Successful |

Real-device large-file benchmarks, reverse transfers and full feature validation are pending. No unmeasured throughput or maximum file size is claimed.

## Deployment

| Component | Platform | URL |
| --- | --- | --- |
| Web application | Vercel | [peerflow-app.vercel.app](https://peerflow-app.vercel.app/) |
| Signaling service | Render | [Health check](https://peerflow-signaling.onrender.com/healthz) |

The repository contains deployment configuration for both platforms. Render's free service may take time to wake after inactivity.

## Design trade-offs and limitations

- The deployed website requires internet access for loading and hosted signaling; local-network file delivery is not the same as fully offline pairing.
- Direct peer connectivity depends on browser and network conditions. There is no TURN relay configured in this deployment, so some restrictive networks cannot establish a connection.
- Large-file receiving depends on browser storage APIs, available storage and device limits. A universal 2 GB transfer guarantee is not claimed.
- Media streaming depends on supported formats and browser capabilities.
- Keep the participating browser sessions active for scheduled transfers and ongoing sharing. A room or server restart can interrupt signaling and recovery.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Protocol](docs/PROTOCOL.md)
- [Testing](docs/TESTING.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Security](SECURITY.md)

## Author

**Shivang Chauhan** · [GitHub](https://github.com/ShivangChauhan055-png)

Built as a practical full-stack engineering project exploring real-time browser communication, distributed session management and resource-aware file transfer.
