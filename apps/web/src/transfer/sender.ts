import { HEADER, pack, type Control } from '@peerflow/protocol'
import { checked } from '../utils/validation'
import { credit, drain } from './flowControl'
import type { Job } from './job'
export async function pump(j: Job, dc: RTCDataChannel, limit: number, send: (m: Control) => void) {
  const {
    id,
    meta: { size },
    signal,
  } = j
  while (j.sent < size) {
    if (j.halted) {
      signal.throwIfAborted()
      await j.wait()
      continue
    }
    signal.throwIfAborted()
    const n = credit(j.sent, j.written, size, Math.min(limit, j.chunk), j.window)
    if (n <= 0) {
      await j.wait()
      continue
    }
    await drain(dc, signal, n + HEADER)
    signal.throwIfAborted()
    const part = await j.file!.slice(j.sent, j.sent + n).arrayBuffer()
    signal.throwIfAborted()
    checked(part.byteLength === n, 'Source changed')
    const hashed = await j.hash!.add(new Uint8Array(part))
    while (j.halted) {
      signal.throwIfAborted()
      await j.wait()
    }
    signal.throwIfAborted()
    dc.send(pack(id, j.sent, hashed.buffer))
    j.sent += n
  }
  while (j.written < size) {
    signal.throwIfAborted()
    await j.wait()
  }
  signal.throwIfAborted()
  j.state = 'Verifying'
  j.digest = await j.hash!.finish()
  signal.throwIfAborted()
  send({ type: 'FINISH', id, size, hash: j.digest })
}
