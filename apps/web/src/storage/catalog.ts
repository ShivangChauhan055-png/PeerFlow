import { file, id, digest, type Metadata } from '@peerflow/protocol'
import { Job } from '../transfer/job'
import type { PartialFile } from '../transfer/checkpoint'
import { local } from './history'
import { directory } from './opfsSink'
type Staged = { id: string; meta: Metadata; hash: string }
export async function catalog(j: Job) {
  const key = j.saved?.key
  if (!key) return
  const entry: Staged = { id: key, meta: j.meta, hash: j.digest }
  await local('staged', (s) => s.put(entry))
}
export async function remove(j: Job) {
  await j.saved?.discard()
  const key = j.saved?.key
  if (key) await local('staged', (s) => s.delete(key)).catch(() => {})
  j.saved = undefined
  if (j.state !== 'Saved') j.state = 'Complete'
}
export async function restore() {
  const jobs: Job[] = []
  const dir = await directory()
  const rows: Staged[] = await local('staged', (s) => s.getAll())
  const protectedKeys = new Set<string>()
  for (const row of rows) {
    if (
      !id.safeParse(row.id).success ||
      !file.safeParse(row.meta).success ||
      !digest.safeParse(row.hash).success
    )
      continue
    protectedKeys.add(row.id)
    try {
      const h = await dir.getFileHandle(row.id)
      const job = new Job(row.meta, 'Receive', 'Local browser', 'Staged')
      job.method = 'stage'
      job.digest = row.hash
      job.saved = { key: row.id, get: () => h.getFile(), discard: () => dir.removeEntry(row.id) }
      jobs.push(job)
    } catch (e) {
      if (e instanceof DOMException && e.name === 'NotFoundError')
        await local('staged', (s) => s.delete(row.id))
    }
  }
  const partials: PartialFile[] = await local('partials', (s) => s.getAll())
  for (const part of partials) {
    if (part.until > Date.now()) {
      protectedKeys.add(part.key)
      continue
    }
    if (id.safeParse(part.key).success && !protectedKeys.has(part.key))
      await dir.removeEntry(part.key).catch(() => {})
    await local('partials', (s) => s.delete(part.id))
  }
  for await (const [key, h] of (
    dir as FileSystemDirectoryHandle & { entries(): AsyncIterable<[string, FileSystemFileHandle]> }
  ).entries()) {
    if (h.kind !== 'file' || protectedKeys.has(key) || !id.safeParse(key).success) continue
    try {
      if ((await h.getFile()).lastModified < Date.now() - 86400000) await dir.removeEntry(key)
    } catch {
      /* Locked by a live writer. */
    }
  }
  return jobs
}
