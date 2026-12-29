import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
const hash = sha256.create()
self.onmessage = async ({ data: { op, data } }: MessageEvent) => {
  try {
    if (op === 'chunk') {
      const part = data as Uint8Array<ArrayBuffer>
      hash.update(part)
      self.postMessage({ result: part }, { transfer: [part.buffer] })
    } else if (op === 'prefix') {
      const file = data as Blob
      for (let i = 0; i < file.size; i += 262144)
        hash.update(new Uint8Array(await file.slice(i, i + 262144).arrayBuffer()))
      postMessage({ result: bytesToHex(hash.clone().digest()) })
    } else postMessage({ result: bytesToHex(hash.digest()) })
  } catch {
    postMessage({ error: 'Could not hash file' })
  }
}
