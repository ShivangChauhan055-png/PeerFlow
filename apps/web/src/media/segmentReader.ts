import { MiB } from '@peerflow/protocol'
import { checked } from '../utils/validation'
export const SEGMENT_LIMIT = 4 * MiB
const cluster = 0x1f43b675
function vint(bytes: Uint8Array, at: number, id = false) {
  const b = bytes[at]
  checked(b)
  const count = Math.clz32(b) - 23
  checked(count <= (id ? 4 : 8) && at + count <= bytes.length)
  let n = id ? b : b & ((1 << (8 - count)) - 1)
  for (let i = 1; i < count; i++) n = n * 256 + bytes[at + i]
  checked(Number.isSafeInteger(n))
  return { n, count }
}
function header(bytes: Uint8Array, pos = 0) {
  const id = vint(bytes, pos, true),
    len = vint(bytes, pos + id.count)
  const start = pos + id.count + len.count
  return { id: id.n, start, end: start + len.n }
}
function children(bytes: Uint8Array) {
  const list: { id: number; data: Uint8Array }[] = []
  for (let pos = 0; pos < bytes.length;) {
    const h = header(bytes, pos)
    checked(h.end <= bytes.length && list.length < 4096)
    list.push({ id: h.id, data: bytes.subarray(h.start, h.end) })
    pos = h.end
  }
  return list
}
function number(bytes: Uint8Array) {
  checked(bytes.length <= 6)
  return bytes.reduce((v, b) => 256 * v + b, 0)
}
function validateTracks(bytes: Uint8Array) {
  const entries = children(bytes).filter((c) => c.id === 0xae)
  checked(entries.length === 1)
  const track = children(entries[0].data)
  checked(!track.some((t) => t.id === 0x6d80))
  const codec = track.find((t) => t.id === 0x86)
  checked(codec && new TextDecoder().decode(codec.data) === 'V_VP8')
  const video = track.find((t) => t.id === 0xe0)
  checked(video)
  for (const dim of children(video.data))
    if (dim.id === 0xb0 || dim.id === 0xba) checked(number(dim.data) <= 4096)
}
export class SegmentReader {
  private cursor = 0
  private end = 0
  private time = -1
  constructor(private file: Blob) {}
  private async at(pos: number) {
    return header(new Uint8Array(await this.file.slice(pos, pos + 12).arrayBuffer()))
  }
  async init() {
    const ebml = await this.at(0)
    checked(ebml.id === 0x1a45dfa3 && ebml.end <= 4096)
    const segment = await this.at(ebml.end)
    checked(segment.id === 0x18538067 && ebml.end + segment.end === this.file.size)
    this.end = this.file.size
    let at = ebml.end + segment.start,
      tracks = false,
      info = false
    for (let count = 0; count < 24; count++) {
      const h = await this.at(at)
      if (h.id === cluster) {
        checked(info && tracks)
        this.cursor = at
        return this.file.slice(0, at).arrayBuffer()
      }
      checked(h.end + at <= 256 * 1024 && at + h.end < this.end)
      const data = new Uint8Array(await this.file.slice(at + h.start, at + h.end).arrayBuffer())
      if (h.id === 0x1654ae6b) {
        checked(!tracks)
        validateTracks(data)
        tracks = true
      }
      if (h.id === 0x1549a966) {
        info = true
        const scale = children(data).find((c) => c.id === 0x2ad7b1)
        checked(!scale || number(scale.data) === 1000000)
      }
      at += h.end
    }
    throw Error('No cluster')
  }
  async next() {
    if (this.cursor === this.end) return null
    const h = await this.at(this.cursor)
    if (h.id === 0x1c53bb6b && this.cursor + h.end === this.end) return null
    checked(h.id === cluster && h.end <= SEGMENT_LIMIT && this.cursor + h.end <= this.end)
    const raw = await this.file.slice(this.cursor, this.cursor + h.end).arrayBuffer()
    const fields = children(new Uint8Array(raw, h.start))
    const time = fields.find((c) => c.id === 0xe7)
    checked(time)
    const ms = number(time.data)
    checked(ms > this.time && ms - this.time <= 5000)
    const blocks = fields.filter((c) => c.id === 0xa3)
    checked(blocks.length && blocks[0].data[3] & 128)
    for (const b of blocks) {
      checked(
        b.data.length >= 5 &&
          b.data[0] === 129 &&
          !(b.data[3] & 6) &&
          b.data[1] * 256 + b.data[2] < 5000,
      )
    }
    this.time = ms
    this.cursor += raw.byteLength
    return raw
  }
}
