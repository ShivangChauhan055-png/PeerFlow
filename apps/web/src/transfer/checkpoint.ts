import type { Metadata } from '@peerflow/protocol'
import { directory } from '../storage/opfsSink'
import { local } from '../storage/history'
import { checked } from '../utils/validation'
import { Hash } from './hash'
export const retention = 600000
export type PartialFile = {
  id: string
  key: string
  peer: string
  meta: Metadata
  offset: number
  until: number
  hash: string
}
export function validate(c: PartialFile, peer: string, meta: Metadata, size: number) {
  return (
    c.peer === peer &&
    c.id === meta.id &&
    c.meta.name === meta.name &&
    c.meta.modified === meta.modified &&
    c.meta.size === meta.size &&
    c.offset > 0 &&
    size === c.offset &&
    size <= meta.size &&
    Date.now() < c.until
  )
}
export async function snapshot(key: string, peer: string, meta: Metadata, offset: number) {
  const worker = new Hash()
  try {
    const file = await (await (await directory()).getFileHandle(key)).getFile()
    checked(file.size === offset, 'Partial file changed')
    const hash = await worker.prefix(file)
    const c: PartialFile = {
      key,
      peer,
      meta,
      offset,
      id: meta.id,
      until: Date.now() + retention,
      hash,
    }
    await local('partials', (s) => s.put(c))
    return c
  } finally {
    worker.stop()
  }
}
export async function discard(c: PartialFile) {
  await (await directory()).removeEntry(c.key).catch(() => {})
  await local('partials', (s) => s.delete(c.id)).catch(() => {})
}
export async function resume(c: PartialFile, peer: string, meta: Metadata, hasher: Hash) {
  const file = await (await (await directory()).getFileHandle(c.key)).getFile()
  checked(
    validate(c, peer, meta, file.size) && (await hasher.prefix(file)) === c.hash,
    'Checkpoint invalid. Cancel and resend.',
  )
  await local('partials', (s) => s.delete(c.id))
}
