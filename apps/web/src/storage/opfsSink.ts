import { MiB } from '@peerflow/protocol'
import { randomId } from '../utils/validation'
import { TaskWorker } from '../workers/rpc'
import type { Sink } from './sink'
export const directory = async () =>
  (await navigator.storage.getDirectory()).getDirectoryHandle('peerflow-v1', { create: true })
export function fits(size: number, available: number) {
  return size + Math.max(8 * MiB, size * 0.1) <= available
}
export async function remaining() {
  const { quota, usage } = await navigator.storage.estimate()
  return Math.max(0, (quota ?? 0) - (usage ?? 0))
}
export async function stage(
  size: number,
  partial?: { key: string; offset: number },
): Promise<Sink> {
  const dir = await directory(),
    key = partial?.key ?? randomId()
  if (!fits(size - (partial?.offset ?? 0), await remaining()))
    throw Error('Insufficient private storage. Free space or choose direct save.')
  const worker = new TaskWorker(
    new Worker(new URL('../workers/storage.worker.ts', import.meta.url), { type: 'module' }),
  )
  let writing: Promise<void> | undefined
  const discard = async () => {
    // Terminating a worker alone can leave the sync handle locked during deletion.
    await writing?.catch(() => {})
    await worker.run('abort').catch(() => {})
    worker.stop()
    for (const delay of [0, 50, 200, 500]) {
      if (delay) await new Promise((done) => setTimeout(done, delay))
      try {
        await dir.removeEntry(key)
        return
      } catch (e) {
        if (e instanceof DOMException && e.name === 'NotFoundError') return
        if (delay === 500) throw e
      }
    }
  }
  try {
    const handle = await dir.getFileHandle(key, { create: !partial })
    if ((await worker.run<number>('open', handle)) !== (partial?.offset ?? 0))
      throw Error('Unexpected private file')
    return {
      kind: 'stage',
      write: (chunk) => (writing = worker.run<void>('write', chunk, [chunk.buffer])),
      async suspend(offset) {
        await writing
        const n = await worker.run<number>('close', offset)
        worker.stop()
        if (n !== offset) throw Error('Checkpoint failed')
        return key
      },
      async close() {
        const length = await worker.run<number>('close')
        worker.stop()
        if (length !== size || (await handle.getFile()).size !== size)
          throw Error('Incomplete staged file')
        return { get: () => handle.getFile(), discard, key }
      },
      abort: () => discard().catch(() => {}),
    }
  } catch (e) {
    await discard()
    throw e
  }
}
export async function probe() {
  const test = await stage(1)
  try {
    await test.write(new Uint8Array([1]))
    await test.close()
    return await remaining()
  } finally {
    await test.abort()
  }
}
