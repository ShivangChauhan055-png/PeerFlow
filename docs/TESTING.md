# Validation and measurements

## Reproduction

Use the repository root, default local origins and free ports 3001 and 5173. The tested runtime is Node 24.24.0 with npm 11.21.3 on an Apple M1 MacBook Air (MacBookAir10,1, 8 GiB, macOS 27.3.1 arm64). Headless Chrome was 159.0.8154.113. Linux CI installs Playwright Chromium. That workflow has not been run on GitHub.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run test:e2e
npm run build
npm run test:production
```

The desktop feasibility check can also run independently with `CHROME_CHANNEL=chrome node tests/probe.mjs`. This uses an ephemeral loopback origin, two real WebRTC peers, a dedicated sync-access worker and a four-byte download.

| Local gate | Result | Scope |
| --- | --- | --- |
| Clean install, lint, typecheck, build | Pass | npm reported zero known vulnerabilities. Install-script policy warnings for optional native packages did not prevent the local checks. |
| Vitest unit | 10 passed | Binary bounds, code collisions, names, adaptive credit, delayed write ACK, fallback budget, quota, ETA, timing, identity and expiry |
| Real Socket.IO and HTTP | 8 passed | Health, origin checks, PIN, role and sender checks, stale generation, revoke, disconnect, rate limits, guest cap, actual process-state replacement |
| Chrome Playwright | 12 passed | All three pairing routes, two-way equality, rejection, cancel, queues, zero bytes, pause, retained-prefix recovery, invalid frames, retry, scheduled start, low quota, digest mismatch cleanup, clipboard, basket, analytics, group, media and responsive layout |
| Compiled smoke | 1 passed | Refresh /join, /settings and /help, CSP, health, real QR and worker-backed 1 MiB download |

The QR test reads the rendered pixels and decodes them with jsQR. It does not exercise a camera. The reverse transfer checks bytes from the small fallback. The picker test substitutes a cancelled chooser followed by an OPFS-backed handle, then uses the real FileSystemWritableFileStream. The system picker and native destination permissions still require manual testing. The low-quota case supplies a tiny storage estimate. The disconnect test deliberately closes the real peer and reopens a new generation, then compares the downloaded random file and displayed SHA-256. Media uses an ephemeral FFmpeg test pattern with VP8 keyframes every second, no audio and 36 seconds duration. Playback advanced before EOF and the observed buffered end was below 21 seconds. No fixture is needed in source control.

## Large-file experiment

After a normal localhost production build, use one of the following opt-in commands. The browser test starts a preview server and the compiled signaling service. Keep the machine awake and allow space for the staged file and export. The test creates a sparse synthetic source in ignored bench-results and a temporary receiver profile. Both the reference and the completed browser download are checked via streaming Node SHA-256.

```sh
BENCH_MIB=100 npm run test:benchmark
BENCH_MIB=2048 npm run test:benchmark
BENCH_MIB=5120 npm run test:benchmark
```

One machine, separate Chrome processes, direct WebRTC, a disk-backed temporary receiver profile and a sparse zero-filled file ending in the eight bytes “PeerFlow”. The timer starts at acceptance and ends when the Download action is observed. It includes integrity and stage close, excludes export and reference checksum time, and has approximately one-second sampling resolution. It measures application throughput on this machine. It does not measure Wi-Fi or phone performance.

| Size | Stage time | Mean MiB/s | Renderer RSS baseline → sampled peak | Export |
| --- | ---: | ---: | --- | --- |
| 2 GiB | 82.78 s | 24.74 | 621.95 → 777.97 MiB | SHA-256 matched |
| 5 GiB | 193.43 s | 26.47 | 641.92 → 795.36 MiB | SHA-256 matched |

2 GiB SHA-256 `cc91f3ffc3e983c365dcb765f5c8aa083881d53d9499c05cae024f5ae594a643`. Over 79 samples the sender and receiver main target JS heaps went from 5.69 and 5.86 MiB to sampled peaks of 7.40 and 18.37 MiB. Peak reported backing storage was 47.07 and 0.76 MiB respectively.

5 GiB SHA-256 `568fd90f48c057a5b9d336f77726dba927c40cdcba4716a06c2d406d31cc1cbb`. This run used the compiled Phase 3 build. The selected path showed Direct and the receiver estimate reported 10,737,421,011 bytes quota and 2,771 bytes used before acceptance. Across 187 samples the main target JS heaps went from 7.03 and 6.20 MiB to peaks of 7.03 and 29.65 MiB. Peak backing storage was 22.05 and 1.55 MiB. The benchmark completed across the 4 GiB offset boundary.

The test samples renderer processes via Chromium SystemInfo and ps, plus per-page Runtime.getHeapUsage via CDP. RSS includes runtime, worker and shared mappings, can double-count shared pages, and excludes other browser processes. Per-page heaps do not isolate worker heaps. Sampled peaks are lower bounds. The test does not prove a universal memory ceiling. The 2 GiB experiment ran on the Phase 2 build using local ports 5174 and 3002. The final benchmark script uses the same localhost defaults as the app.

**Recorded failure.** The first 2 GiB run used two isolated nonpersistent contexts. The receiver reported a private-storage write failure after the last successful sample at 24.23% (about 496 MiB). The initial probe had reported about 10 GiB quota. No completion was reported. The precise browser limit was not established. A fresh disk-backed receiver profile succeeded. Test the intended storage mode on each device.

## Physical release checklist

These are open manual checks. Phone-sized Chrome windows only validate layout. No physical mobile device was tested.

- [ ] On the M1 Mac and Android Chrome, open the same trusted HTTPS site. Check QR camera, code with leading zeros, link, approval, optional PIN, denial, rotation and expiry. Repeat with iPhone Safari, Windows Chrome and Firefox where available.
- [ ] Try both directions over the same Wi-Fi and over a personal hotspot. Record device, OS, browser, route, sink, available storage, file size, elapsed time, ACK throughput, memory baseline and peak, checksum and observed failures.
- [ ] Start with 1 MiB, then 100 MiB, 1 GiB, 2 GiB and 5 GiB only when the sink supports them. Use a synthetic file and an authorized real movie. Compare the exported file’s SHA-256 to the original using a trusted local checksum tool, such as `shasum -a 256` on macOS. Verify the file opens from device storage after closing the tab.
- [ ] Test Unicode, duplicate names, empty files, native picker cancellation, permission denial, inadequate quota, failed export and an interrupted active write. Verify an opted-in retained partial and a mismatched prefix. Confirm cleanup after discard.
- [ ] Test WAN loss after connection without severing the LAN, client isolation, guest removal and server restart. Verify graceful failures and Retry. Record Unknown routes as Unknown.
- [ ] Exercise host plus three guests, mixed decisions and departure during fan-out. Check a supported WebM, unsupported codec fallback, schedule suspension and clipboard denial.
- [ ] On actual hosted services verify HTTPS health, WebSocket allowlist, cold starts, direct deep-link refresh and no upload endpoint. Do not tag a release until the owner approves the results.
