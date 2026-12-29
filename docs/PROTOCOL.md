# Protocol v1

## Signaling

Send one schema-checked object and a Socket.IO acknowledgment callback. A reply is either `{ok:true,...}` with only the requested fields or `{ok:false,error}`. The server associates the socket with a member. No caller-provided sender ID participates in authorization. The envelope cap is 24 KiB. See packages/protocol/src/schemas.ts for exact types.

| Request | Check and effect |
| --- | --- |
| room:create, room:join | Unbound socket, rate and capacity checks, optional salted PIN. Create returns host authority and invite. Join creates a pending request only. |
| room:approve, room:reject | Host consumes a live request in its room. Approval emits room:joined and fresh room:peers lists. |
| room:rotate-invite, room:revoke | Host invalidates previous invite and pending requests. |
| room:resume | Match room, member and separate bearer proof. Replace prior socket binding and rotate proof. |
| room:heartbeat, room:leave | Bound presence or explicit departure. A pending socket can withdraw. |
| room:kick, room:close | Host-only removal or teardown. |
| rtc:offer, rtc:answer, rtc:ice, rtc:restart | Match target, approved pair and generation. Offer and answer also enforce direction and state. Restart increases generation. |

Pending notifications use room:join-request, room:withdrawn and room:error. Ended membership emits room:closed. Candidate queues accept at most 100 entries before a remote description is applied.

## Reliable ordered data channels

The control channel carries validated JSON. HELLO exchanges version, maximum frame payload and storage methods. Control messages are checked against the 70,000-byte cap. The sender also checks negotiated SCTP capacity. TEXT limits plaintext to 65,536 UTF-8 bytes. PUBLISH, REQUEST, DENY and WITHDRAW reference only explicitly published basket items. No HTML is evaluated.

1. FILE_OFFER announces the ID, sanitized name, byte size, media type and source modification time. The receiver can REJECT. BUSY resolves collisions.
2. ACCEPT and READY follow a successful sink open. READY specifies method, expected size, committed offset, optional prefix digest and retention choice. No binary send starts sooner.
3. Files use the files channel. Slices are usually 8, 16 or 32 KiB. The final slice and the remaining receiver credit can be smaller. A missing SCTP limit falls back to 16 KiB including framing. ACK contains cumulative written offset and outstanding receiver pressure. It follows write success and never advances past sent bytes. It is not an fsync guarantee.
4. PAUSE stops new scheduling while in-flight writes drain. Both sides must release their pause. CANCEL aborts and ERROR reports a bounded reason. Old IDs are remembered briefly to tolerate late frames.
5. FINISH is sent only after the final ACK or a zero-length file. The receiver checks exact length and the worker SHA-256, flushes and closes storage, then sends COMPLETE with the sink. The sender reports peer completion. A staged receiver still needs export.

Binary integers use network byte order.

| Byte range | Field |
| --- | --- |
| 0–1 | Magic 0x5046 |
| 2 | Protocol 1 |
| 3 | Kind 1 file, 2 media |
| 4–19 | 128-bit transfer ID |
| 20–27 | Unsigned offset. Values above Number.MAX_SAFE_INTEGER fail. |
| 28–31 | Declared payload length, from 1 to 32,768 |
| 32 onward | Exactly that many payload bytes |

Frames must match the accepted ID, exact next offset, available credit and declared size. No ordering guarantee across independent channels is assumed. For media, the media channel serializes PLAY, NEXT credit, PART declaration, kind-2 frames with offsets relative to the unit, END and STOP. The receiver never assembles more than one unit at once.
