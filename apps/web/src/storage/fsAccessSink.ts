import type { Sink } from './sink'
type Picker = (opts: { suggestedName: string }) => Promise<FileSystemFileHandle>
export const picker = (globalThis as typeof globalThis & { showSaveFilePicker?: Picker })
  .showSaveFilePicker
export async function disk(name: string, size: number): Promise<Sink> {
  if (!picker) throw Error('Direct save unavailable')
  const handle = await picker.call(window, { suggestedName: name })
  const writer = await handle.createWritable()
  return {
    kind: 'disk',
    write: async (chunk) => writer.write(chunk),
    close: async () => {
      await writer.close()
      if ((await handle.getFile()).size !== size) throw Error('Check the size of the saved file.')
    },
    abort: () => writer.abort().catch(() => {}),
  }
}
