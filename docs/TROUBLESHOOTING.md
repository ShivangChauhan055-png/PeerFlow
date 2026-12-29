# Troubleshooting

| Symptom | What to check |
| --- | --- |
| Connecting or signaling unavailable | Visit the backend /healthz. Check the exact web origin, WSS upgrade and backend readiness. Allow time for a sleeping instance to wake. |
| QR opens an unreachable page on a phone | A localhost URL belongs to the phone itself. Use a trusted HTTPS origin reachable from both devices. The code still requires access to the same signaling service. |
| No join request | Check PIN and invite expiry. A request expires after one minute. Rotate and try again if needed. A two-member room accepts only one guest. Rate-limited devices should wait before retrying. |
| Approved but disconnected | Try Retry. Connect both devices to the same accessible Wi-Fi or hotspot. Guest isolation, restrictive NAT, VPN policy or UDP filtering can prevent a direct route. Configure authorized STUN if appropriate. There is no silent relay. |
| Signaling returns after a restart | If the room disappeared, create a fresh room and reselect files. A connected data path can survive temporary signaling loss while the underlying route stays available. |
| Direct save missing | Secure context, compatible picker and writable permission are necessary. Canceling the picker leaves the offer pending. Use the staging option if offered. |
| Staging fails despite free space | Browser quota is an estimate. Private browsing may fail during a large write. Try a regular profile, free space, discard old temporary files in Settings, check storage again, or use direct save. |
| File says Staged | Open Download or Save as. Verify the resulting size and hash before discarding. A large download may require a second copy’s worth of disk. If export fails, retain the stage and retry a supported save method. |
| Resume unavailable | Retention must have been selected before staging, bytes must have been written, and both peers and source must survive in the same room. Consent again after Retry. If verification fails, cancel and reselect. |
| Stream rejected or stalled | Use Transfer for unsupported formats or browsers. The player accepts a narrow VP8 WebM profile, requires a playback gesture and stops after prolonged inactivity. |
| Scheduled start missed | Keep the original tab awake, visible and connected. Use Send now to confirm a missed start. |
| Clipboard permission denied | Paste manually. Received text remains plain text. Copy only when intended. |
| Browser checks fail to start | Stop other servers on ports 5173 and 3001. Use the localhost defaults, installed Chrome on macOS or Playwright Chromium on Linux. Check that the architecture-specific FFmpeg test executable is available. |

For diagnostics, record versions, connection mode, sink, size, error and reproduction steps. Redact tokens, addresses, device names, filenames, QR codes and screenshots of private material.
