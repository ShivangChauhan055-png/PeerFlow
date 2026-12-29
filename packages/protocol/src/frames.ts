import { MAX_CHUNK, VERSION } from './constants.js'
export const HEADER = 32
export function pack(id: string, offset: number, payload: ArrayBuffer, kind = 1) {
  if (
    !/^[0-9a-f]{32}$/.test(id) ||
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    !payload.byteLength ||
    payload.byteLength > MAX_CHUNK ||
    ![1, 2].includes(kind)
  )
    throw Error('Invalid frame')
  const raw = new ArrayBuffer(HEADER + payload.byteLength),
    view = new DataView(raw)
  view.setUint16(0, 0x5046)
  view.setUint8(2, VERSION)
  view.setUint8(3, kind)
  for (let i = 0; i < 16; i++) view.setUint8(4 + i, parseInt(id.slice(i * 2, i * 2 + 2), 16))
  view.setBigUint64(20, BigInt(offset))
  view.setUint32(28, payload.byteLength)
  new Uint8Array(raw, HEADER).set(new Uint8Array(payload))
  return raw
}
export function unpack(raw: ArrayBuffer, kind = 1) {
  if (
    !(raw instanceof ArrayBuffer) ||
    raw.byteLength <= HEADER ||
    raw.byteLength > HEADER + MAX_CHUNK
  )
    throw Error('Invalid size')
  const view = new DataView(raw),
    offset = Number(view.getBigUint64(20))
  if (
    view.getUint16(0) !== 0x5046 ||
    view.getUint8(2) !== VERSION ||
    view.getUint8(3) !== kind ||
    !Number.isSafeInteger(offset) ||
    view.getUint32(28) !== raw.byteLength - HEADER
  )
    throw Error('Invalid header')
  const id = Array.from(new Uint8Array(raw, 4, 16), (b) => b.toString(16).padStart(2, '0')).join('')
  return { id, offset, payload: new Uint8Array(raw, HEADER) }
}
