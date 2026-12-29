# Architecture

## Room lifecycle

Express serves health and public STUN configuration. Socket.IO accepts WebSocket handshakes only from exact origins. One Node process holds rooms, code and capability indexes, pending requests, member bindings, pair generations and fixed-window rate counters. A restart loses these entries. Horizontal scaling needs shared authorization, limits, timers and a Socket.IO adapter.

A host chooses one guest or up to three. Admission accepts a random fragment secret or six-digit code and the configured PIN. The host receives a one-minute request with a display name. Approval consumes it and creates one pair for each existing member. A pair’s earlier member offers. No unapproved peer gets a connection. Rotating or revoking clears pending requests while preserving approved pairs.

Invites last ten minutes by default. Heartbeats run every 20 seconds. The default idle and absolute limits are 30 minutes and four hours. Disconnected members have 90 seconds to rebind with a separate secret, rotated on success. Signaling loss alone leaves working data channels alive. A lost registry cannot recover membership. Retry rotates the pair generation and immediately invalidates previous routing. Closing a host room removes every guest.

## Browser lifecycle

React uses a reducer to render changes to the room controller. A Link owns one RTCPeerConnection and its Engine, Workspace and Stream. UI components issue actions. File pumps, disk I/O and hashing run independently of renders. Progress samples are displayed at about four updates per second. The app polls getStats every four seconds and looks for the selected or nominated candidate pair. Missing evidence yields Unknown.

Each pair has one active file job in either direction. Simultaneous offers favor the designated initiator and defer the other queue. A sender can have two outbound jobs and at most 32 pending jobs per pair. Fan-out reuses the source File reference while creating independent jobs, transfer IDs, buffers, hash states and decisions. One file is never split across recipients.

The sender maintains a 1 MiB data channel high-water threshold, 256 KiB drain threshold and at most 2 MiB outstanding unacknowledged. Incoming writes serialize with a 256-frame and 2 MiB ceiling. A flooded or inconsistent peer is disconnected. The capped memory fallback reserves at most 32 MiB of file payload across eight outstanding small downloads. Creating a Blob can temporarily duplicate bytes. Browser heaps, native WebRTC queues, media decoders and disk caches are additional. These limits do not imply a fixed process RSS.

## Storage and recovery

The picker runs directly from the acceptance gesture. OPFS is tested by a worker write, flush and close. The receiver requires estimated free space equal to the selected size plus the greater of 10% or 8 MiB. An estimate can be inaccurate. Random keys under peerflow-v1 isolate application paths. Actual errors abort the job without selecting another sink automatically.

The browser’s IndexedDB has three stores. History contains timings, byte counts, mode, method, retry count and outcome. The staged catalog holds the safe file metadata, digest and OPFS key until discard. Partial records include peer, original transfer identity, file metadata, verified prefix digest, offset and expiry. A startup sweep removes expired partials and abandoned uncatalogued files older than a day. Browser eviction, clearing site data and private-window closure can remove local data.

On a retained disconnect, the receiver stops scheduling writes, truncates to the last acknowledged writer position, flushes and closes. A worker hashes the retained prefix. On a fresh connection the sender reoffers the original File with the same transfer ID. Acceptance checks peer, metadata, expiry, length and a new disk digest. The sender also recomputes the original prefix and rejects differences before reading the suffix. Both hash states include the entire prefix. Final SHA-256 covers every byte. This works within the original live session. When a tab reloads, a new transfer requires reselection and fresh acceptance. Finished OPFS files can be found in Settings after reload.

## Video profile

A small in-house EBML reader runs in a dedicated worker. Supported input is finite WebM with a known Segment length, a single VP8 track, millisecond timecodes, no content encodings, a bounded initialization header and contiguous, keyframe-led SimpleBlock clusters. No lacing, arbitrary seeking, encrypted media handling, remuxing or transcoding. Cluster timestamps must advance by at most five seconds. Initialization is capped at 256 KiB, clusters at 4 MiB. Trailing Cues may be omitted from transmission. One receiver credit requests one complete unit on a separate channel. The next credit waits for SourceBuffer updateend and less than 15 seconds ahead. The player trims old playback, caps retained segment accounting at 48 MiB and 120 units, and stops on parse, quota or playback errors. Native controls cover buffered playback. Use ordinary transfer for incompatible content.

Reference points include [WebRTC peer connections](https://webrtc.org/getting-started/peer-connections), [data-channel buffering](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Using_data_channels), [save picker activation](https://developer.mozilla.org/en-US/docs/Web/API/Window/showSaveFilePicker), [private storage](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system) and [MediaSource capability detection](https://developer.mozilla.org/en-US/docs/Web/API/MediaSource/isTypeSupported_static).
