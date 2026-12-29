# Security and privacy

## Reporting

Please send a private report to the repository owner. Use GitHub private vulnerability reporting if enabled. Include the version, browser, affected component, expected behavior, observed impact and a minimal synthetic reproduction. Exclude real files, credentials, network addresses and live invitations. Avoid public reports containing private details. An owner contact address and disclosure policy must be confirmed before a public release.

## Trust model

- Use HTTPS and WSS with exact origins in production. The edge terminates TLS. The server is trusted to bind peer identities and exchange SDP and ICE. WebRTC DTLS protects data in transit. It cannot establish the real identity of a person or protect against compromised application delivery or malicious signaling.
- The service sees IP information, names, membership and negotiation metadata. The protocol has no cloud upload endpoint, file message, clipboard or media event on signaling. A malicious client can encode arbitrary data into any permitted string. No content-scanning guarantee is made. Do not log raw handshakes, invites, PINs, SDP, candidates, filenames, file digests or clipboard values.
- Browser links carry 32 random bytes in a fragment that is cleared immediately. A six-digit invitation can be guessed. Invitation expiry, host approval, optional salted scrypt PIN, per-address and per-room limits reduce exposure. A nickname can be copied. Confirm participants in a separate trusted conversation.
- Room ID alone grants no access. Membership and invitation proofs are separate. Reconnection uses a hashed bearer proof with rotation and a short grace period. Revocation invalidates pending and future invitations. A host can remove guests or close the room. This cannot remotely erase delivered content or stop malicious modified clients from communicating elsewhere.
- Approved peers can send untrusted content. The app renders text as text, never automatically opens received files or URLs, never monitors the system clipboard, normalizes display names, limits metadata and checks binary lengths, IDs and offsets. A matching SHA-256 proves consistency with the sender’s digest, not safety. Do not execute unknown files. Share only content you are permitted to distribute.

## Storage

Temporary files live on the receiver. Staging retains name, size, modification time, MIME, hash and a random local storage key for export. Opt-in disconnect recovery retains the prefix under a random key for up to ten minutes in a live room. Cleanup after a crash needs a later visit. Completed stages persist until discarded or evicted. Local transfer history contains metadata only, without names or clipboard text, and is trimmed during use to 50 records and seven days. Clear history and discard temporary copies separately in Settings. Browser downloads and explicitly saved files are outside the app’s control.

## Operator review

- Validate deployment origins for HTTP and WebSocket clients. The Socket.IO handshake uses [allowRequest](https://socket.io/docs/v4/handling-cors/) in addition to CORS. Origin checks alone cannot authenticate non-browser callers. The frontend build embeds a restrictive CSP with the exact signaling HTTP and WebSocket origins. Frame restrictions are delivered by hosting headers.
- Default limits include 1,000 rooms, six pending requests per room, at most four members, 15 room creations and 24 joins per IP per minute, 20 admission attempts per room per minute and eight simultaneous PIN derivations per process. Apply upstream connection and abuse controls appropriate to the deployment. Only trust an address forwarded by a verified proxy. In-memory limits reset on process restart.
- No TURN endpoint or long-lived credential is bundled. STUN is optional and reveals network details to its operator. Avoid adding unreviewed relay, caching or analytics services.
- Keep the dependency lockfile under review. A passing dependency audit and local tests are limited evidence. Review changes to signaling, browser permissions, workers, protocol guards and CSP before each release. Do not serve test fixtures or development tooling in production.
