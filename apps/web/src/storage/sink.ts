import { SMALL, type Metadata, type SinkKind } from '@peerflow/protocol'
import { memory } from './blobSink'
import { disk, picker } from './fsAccessSink'
import { fits, stage } from './opfsSink'
export type Saved = { get: () => Promise<Blob>; discard: () => Promise<void>; key?: string }
export type Sink = {
  kind: SinkKind
  suspend?: (offset: number) => Promise<string>
  write: (data: Uint8Array<ArrayBuffer>) => Promise<void>
  close: () => Promise<Saved | void>
  abort: () => Promise<void>
}
export function choices(size: number, available: number, direct = !!picker): SinkKind[] {
  const methods: SinkKind[] = []
  if (direct) methods.push('disk')
  if (fits(size, available)) methods.push('stage')
  if (size <= SMALL) methods.push('memory')
  return methods
}
export async function openSink(method: SinkKind, file: Metadata) {
  if (method === 'disk') return disk(file.name, file.size)
  if (method === 'stage') return stage(file.size)
  return memory(file.size)
}
export async function download(item: Saved, file: Metadata, toDisk = false) {
  if (toDisk) {
    const dest = await disk(file.name, file.size)
    try {
      const source = await item.get()
      if (source.size !== file.size) throw Error('Staged file changed')
      for (let n = 0; n < source.size; n += 262144)
        await dest.write(new Uint8Array(await source.slice(n, n + 262144).arrayBuffer()))
      await dest.close()
    } catch (e) {
      await dest.abort()
      throw e
    }
  } else {
    const source = await item.get()
    if (source.size !== file.size) throw Error('Staged file changed')
    const url = URL.createObjectURL(source),
      a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
}
