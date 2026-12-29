import { file, safeName } from '@peerflow/protocol'
export const randomId = () => crypto.randomUUID().replaceAll('-', '')
export const describe = (f: File) =>
  file.parse({
    id: randomId(),
    name: safeName(f.name),
    mime: f.type.slice(0, 128),
    modified: Math.max(0, f.lastModified),
    size: f.size,
  })
export const message = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong. Try again.'
export function checked(condition: unknown, error = 'Invalid peer message'): asserts condition {
  if (!condition) throw Error(error)
}
