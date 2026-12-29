import { it, expect } from 'vitest'
import { scheduleState } from '../../apps/web/src/transfer/scheduler'
import { adapt } from '../../apps/web/src/transfer/flowControl'
import { validate } from '../../apps/web/src/transfer/checkpoint'
import { MiB, WINDOW } from '@peerflow/protocol'
it('only starts schedules inside an active window', () => {
  expect(scheduleState(100, 0, true, true)).toBe('Scheduled')
  expect(scheduleState(100, 101, true, true)).toBe('Queued')
  for (const [time, visible, ready] of [
    [100, false, true],
    [20000, true, true],
    [150, true, false],
  ] as const)
    expect(scheduleState(100, time, visible, ready)).toBe('Missed')
})
it('reduces credit on pressure and clamps fast links', () => {
  expect(adapt(100 * MiB, 0).window).toBe(WINDOW)
  expect(adapt(100 * MiB, MiB).window).toBeLessThan(WINDOW)
})
it('rejects stale checkpoints, different peers and sizes', () => {
  const meta = { id: 'abc', name: 'f', modified: 2, size: 16, mime: '' }
  const c = {
    id: meta.id,
    key: 'key',
    peer: 'alice',
    meta,
    offset: 8,
    until: Date.now() + 10000,
    hash: '',
  }
  expect(validate(c, 'alice', meta, 8)).toBe(true)
  expect(validate(c, 'bob', meta, 8)).toBe(false)
  expect(validate(c, 'alice', meta, 7)).toBe(false)
  expect(validate({ ...c, until: 0 }, 'alice', meta, 8)).toBe(false)
})
