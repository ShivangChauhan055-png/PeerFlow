# PeerFlow interview notes

**Problem.** Two devices need to exchange files without a cable, account or server upload. PeerFlow uses a temporary browser room. The host approves a QR, code or link request, then each individual file needs acceptance.

**Architecture.** Node, Express and Socket.IO coordinate membership, SDP and ICE. A single volatile registry favors simplicity and loses state on restart. React and TypeScript manage the UI. Shared Zod schemas validate signaling and WebRTC controls. Each approved pair uses ordered control, file and media channels. Direct WebRTC may cross the internet and requires trusted signaling.

**The important bottleneck.** A data-channel buffer tells us how far local networking is behind. It cannot measure the receiving disk. A second credit bound counts sent bytes minus written ACKs. The sender slices one chunk at a time, caps queued network data at 1 MiB and outstanding writes at 2 MiB, and adapts to ACK speed and pressure. Offsets are 64-bit on the wire. The receiver serializes worker hashing and writes. It confirms completion only after digest, size and writer close.

**Storage.** Prefer the writable picker. OPFS is a temporary private stage with explicit export. Memory fallback is limited to 32 MiB across active small files. Same-session recovery checks retained metadata, on-disk prefix, original File prefix and final SHA-256. Refresh loses active source references.

**Tradeoffs.** A small mesh avoids server replication at the cost of one copy per recipient. A bounded worker reads a narrow video-only VP8 WebM profile. The player requests complete clusters according to playback buffer credit. There is no public relay or offline pairing guarantee.

**Evidence.** A 2 GiB same-Mac Chrome 159 test staged at 24.74 MiB/s in 82.78 seconds. The exported SHA-256 matched. Aggregate sampled renderer RSS grew from 622 to 778 MiB. A 5 GiB run staged in 193.43 seconds at 26.47 MiB/s with matching exported SHA-256 and 795.36 MiB peak renderer RSS. An earlier isolated-profile attempt failed a storage write despite the estimate. These measurements do not establish physical phone performance. See [testing](docs/TESTING.md) for methodology and release gates.
