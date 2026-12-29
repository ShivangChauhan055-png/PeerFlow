import { it, expect } from 'vitest'
import { WINDOW, SMALL, MiB } from '@peerflow/protocol'
import { credit, payloadLimit } from '../../apps/web/src/transfer/flowControl'
import { memory } from '../../apps/web/src/storage/blobSink'
import { fits } from '../../apps/web/src/storage/opfsSink'
import { eta } from '../../apps/web/src/utils/format'
import { push } from '../../apps/web/src/transfer/receiver'
import { Job } from '../../apps/web/src/transfer/job'
it('bounds application and framing budgets', () => {
  expect(credit(WINDOW, 0, 5 * MiB, 32768)).toBe(0)
  expect(() => credit(1, 2, 3, 4)).toThrow()
  expect(payloadLimit(16384)).toBe(16352)
  expect(eta(100, 20, 10)).toBe('8s')
  expect(fits(MiB, MiB)).toBe(false)
})
it('rejects gaps and uncredited data', () => {
  const j = new Job(
    { id: 'a'.repeat(32), name: 'a', size: 5 * MiB, mime: '', modified: 0 },
    'Receive',
    'host',
    'Transferring',
  )
  expect(() => push(j, 1, new Uint8Array(1))).toThrow()
  for (let i = 0; i < WINDOW; i += 32768) push(j, i, new Uint8Array(32768))
  expect(() => push(j, WINDOW, new Uint8Array(1))).toThrow()
})
it('enforces aggregate fallback limit and length', async () => {
  const m = memory(SMALL)
  expect(() => memory(1)).toThrow()
  await expect(m.close()).rejects.toThrow()
  await m.abort()
  expect(() => memory(SMALL + 1)).toThrow()
})
it('does not ACK while the storage write is pending', async () => {
  const { flush } = await import('../../apps/web/src/transfer/receiver')
  const j = new Job(
    { id: 'a'.repeat(32), name: 'a', size: 2, mime: '', modified: 0 },
    'Receive',
    'host',
    'Transferring',
  )
  let done!: () => void
  const pending = new Promise<void>((resolve) => {
    done = resolve
  })
  j.writer = { kind: 'stage', write: () => pending, close: async () => {}, abort: async () => {} }
  j.hash = { add: async (n) => n } as NonNullable<Job['hash']>
  const replies: unknown[] = []
  push(j, 0, new Uint8Array(2))
  const flushed = flush(j, (reply) => replies.push(reply))
  await Promise.resolve()
  expect(replies).toHaveLength(0)
  expect(j.written).toBe(0)
  done()
  await flushed
  expect(replies).toMatchObject([{ type: 'ACK', offset: 2 }])
})
