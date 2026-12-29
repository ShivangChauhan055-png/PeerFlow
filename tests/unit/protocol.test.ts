import { it, expect } from 'vitest'
import { pack, unpack, control, safeName } from '@peerflow/protocol'
import { code } from '../../apps/signaling/src/auth'
const id = 'a'.repeat(32)
it('round trips offsets above 4 GiB and rejects unsafe frames', () => {
  const buf = pack(id, 2 ** 36, new Uint8Array([5]).buffer)
  expect(unpack(buf)).toMatchObject({ id, offset: 2 ** 36 })
  for (const i of [0, 2, 3, 28]) {
    const copy = buf.slice(0)
    new Uint8Array(copy)[i] ^= 1
    expect(() => unpack(copy)).toThrow()
  }
  new DataView(buf).setBigUint64(20, 2n ** 53n)
  expect(() => unpack(buf)).toThrow()
  expect(() => pack(id, -1, buf)).toThrow()
  expect(() => pack(id, 0, new ArrayBuffer(32769))).toThrow()
})
it('rejects unsafe metadata and normalizes paths', () => {
  expect(safeName('../demo\\file\u202e')).toBe('_demo_file_')
  expect(
    control.safeParse({
      type: 'FILE_OFFER',
      file: { id, name: '../a', mime: '', modified: 1, size: 2 },
    }).success,
  ).toBe(false)
  expect(control.safeParse({ type: 'ACK', id, offset: -1, pressure: 0 }).success).toBe(false)
})
it('preserves leading zeroes and retries collisions', () => {
  let n = 0
  expect(code(new Map([['000000', 1]]), () => n++)).toBe('000001')
})
