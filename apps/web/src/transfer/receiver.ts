import { WINDOW, type Control } from '@peerflow/protocol'
import { checked } from '../utils/validation'
import type { Job } from './job'
export function push(j: Job, offset: number, chunk: Uint8Array<ArrayBuffer>) {
  checked(
    j.direction === 'Receive' &&
      j.state === 'Transferring' &&
      offset === j.received &&
      offset + chunk.length <= j.meta.size &&
      offset + chunk.length - j.written <= WINDOW &&
      j.queue.length < 256,
  )
  j.received += chunk.length
  j.queue.push(chunk)
}
export async function flush(j: Job, send: (m: Control) => void) {
  if (j.writing) return
  j.writing = true
  try {
    while (j.queue.length) {
      const part = j.queue.shift()!,
        n = part.length
      const data = await j.hash!.add(part)
      j.signal.throwIfAborted()
      await j.writer!.write(data)
      j.signal.throwIfAborted()
      j.progress(j.written + n)
      if (!j.queue.length || j.written === j.meta.size || j.written - j.pressure >= 131072) {
        j.pressure = j.written
        send({ type: 'ACK', id: j.id, offset: j.written, pressure: j.received - j.written })
      }
    }
  } finally {
    j.writing = false
  }
}
