import { SMALL } from '@peerflow/protocol'
import type { Sink } from './sink'
let reserved = 0,
  slots = 0
export function memory(size: number): Sink {
  if (!Number.isSafeInteger(size) || size < 0 || size > SMALL - reserved || slots >= 8)
    throw Error('Memory limit reached. Discard a previous download or use disk storage.')
  // Keep one bounded allocation even if an approved peer sends tiny frames.
  let buffer: Uint8Array<ArrayBuffer> | undefined = new Uint8Array(size),
    at = 0,
    released = false
  reserved += size
  slots++
  const release = async () => {
    buffer = undefined
    if (!released) {
      released = true
      reserved -= size
      slots--
    }
  }
  return {
    kind: 'memory',
    async write(data) {
      if (!buffer || at + data.length > size) throw Error('Excess file data')
      buffer.set(data, at)
      at += data.length
    },
    async close() {
      if (!buffer || at !== size) throw Error('Incomplete download')
      const blob = new Blob([buffer], { type: 'application/octet-stream' })
      buffer = undefined
      return { get: async () => blob, discard: release }
    },
    abort: release,
  }
}
