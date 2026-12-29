type SyncFile = {
  write: (data: Uint8Array, options: { at: number }) => number
  flush: () => void
  close: () => void
  getSize: () => number
  truncate: (n: number) => void
}
let writer: SyncFile | undefined
self.onmessage = async ({ data: { op, data } }: MessageEvent) => {
  try {
    let result
    if (op === 'open') {
      const handle = data as FileSystemFileHandle & { createSyncAccessHandle(): Promise<SyncFile> }
      writer = await handle.createSyncAccessHandle()
      result = writer.getSize()
    } else if (op === 'write' && writer) {
      const bytes = data as Uint8Array
      if (writer.write(bytes, { at: writer.getSize() }) !== bytes.byteLength)
        throw Error('Short write')
    } else if (op === 'abort') {
      writer?.close()
      writer = undefined
    } else if (op === 'close' && writer) {
      if (typeof data === 'number') writer.truncate(data)
      writer.flush()
      result = writer.getSize()
      writer.close()
      writer = undefined
    } else throw Error('Storage is closed')
    postMessage({ result })
  } catch {
    postMessage({
      error: 'Private storage write failed. Check free space and browser permissions.',
    })
  }
}
export {}
