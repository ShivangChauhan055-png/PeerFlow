import { z } from 'zod'
import { file, id, pack, unpack, type Metadata } from '@peerflow/protocol'
import { TaskWorker } from '../workers/rpc'
import { checked, describe, message } from '../utils/validation'
import { drain } from '../transfer/flowControl'
import { MediaBuffer, supported } from './mediaBuffer'
import { SEGMENT_LIMIT } from './segmentReader'
const protocol = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('PLAY'), file, codec: z.literal('vp8') }),
  z.strictObject({ type: z.literal('NEXT'), id }),
  z.strictObject({
    type: z.literal('PART'),
    id,
    size: z.number().int().positive().max(SEGMENT_LIMIT),
  }),
  z.strictObject({ type: z.literal('END'), id }),
  z.strictObject({ type: z.literal('STOP'), id }),
])
type Message = z.infer<typeof protocol>
export class Stream {
  meta?: Metadata
  state = ''
  error = ''
  count = 0
  private worker?: TaskWorker
  private sink?: MediaBuffer
  private outgoing?: ArrayBuffer
  private incoming?: Uint8Array<ArrayBuffer>
  private offset = 0
  private waiting = false
  private busy = false
  private abort = new AbortController()
  private recent = ''
  private last = 0
  constructor(
    private dc: RTCDataChannel,
    private limit: () => number,
    private refresh: () => void,
  ) {
    dc.onmessage = (e) => {
      try {
        this.receive(e.data)
      } catch {
        this.stop('Incompatible media. Use Transfer instead.')
      }
    }
  }
  get playing() {
    return !!this.sink
  }
  private send(m: Message) {
    checked(this.dc.readyState === 'open')
    this.dc.send(JSON.stringify(m))
  }
  async offer(f: File) {
    if (this.meta) return
    const meta = (this.meta = describe(f))
    this.last = Date.now()
    this.error = ''
    this.state = 'Checking format'
    this.refresh()
    const worker = (this.worker = new TaskWorker(
      new Worker(new URL('../workers/media.worker.ts', import.meta.url), { type: 'module' }),
    ))
    try {
      const init = await worker.run<ArrayBuffer>('init', f)
      if (this.worker !== worker) return
      this.outgoing = init
      this.send({ type: 'PLAY', file: meta, codec: 'vp8' })
      this.state = 'Waiting for playback approval'
    } catch (e) {
      if (this.worker === worker) this.stop(message(e))
    }
    this.refresh()
  }
  async accept(video: HTMLVideoElement) {
    if (!this.meta || this.state !== 'Incoming stream' || !supported()) return
    this.state = 'Buffering'
    this.refresh()
    const sink = (this.sink = new MediaBuffer(video))
    try {
      await sink.open()
      if (sink === this.sink) this.pull()
    } catch {
      if (sink === this.sink) this.stop('Playback unavailable. Use Transfer instead.')
    }
  }
  private pull() {
    if (
      !this.sink ||
      this.waiting ||
      this.busy ||
      !this.meta ||
      this.state === 'Fully buffered' ||
      this.sink.ahead >= 15
    )
      return
    this.waiting = true
    this.send({ type: 'NEXT', id: this.meta.id })
  }
  tick() {
    if (this.meta && Date.now() - this.last > 180000 && this.state !== 'Fully buffered')
      this.stop('Stream timed out')
    if (this.sink?.buffer && this.dc.readyState === 'open') this.pull()
  }
  private receive(raw: unknown) {
    this.last = Date.now()
    if (typeof raw === 'string') {
      checked(raw.length <= 2048)
      const m = protocol.parse(JSON.parse(raw))
      if (m.type === 'PLAY') {
        if (this.meta || !supported()) {
          this.send({ type: 'STOP', id: m.file.id })
          this.error = 'Unsupported or busy. Use Transfer instead.'
          return
        }
        this.meta = m.file
        this.state = 'Incoming stream'
        this.error = ''
        this.refresh()
        return
      }
      if (m.id === this.recent || !this.meta || this.meta.id !== m.id) return
      if (m.type === 'STOP') {
        this.stop('Peer stopped playback. Use Transfer for the original file.', false)
        return
      }
      checked(!this.busy)
      if (m.type === 'NEXT') {
        checked(this.worker)
        void this.transmit(m.id)
        return
      }
      checked(this.waiting && this.sink && !this.incoming)
      if (m.type === 'END') {
        this.sink.finish()
        this.state = 'Fully buffered'
        this.waiting = false
        return
      }
      checked(this.count + m.size <= this.meta.size && (this.count > 0 || m.size <= 262144))
      this.incoming = new Uint8Array(m.size)
      this.offset = 0
      return
    }
    const f = unpack(raw as ArrayBuffer, 2)
    if (f.id === this.recent) return
    checked(
      this.meta?.id === f.id &&
        this.incoming &&
        this.waiting &&
        this.sink &&
        f.offset === this.offset,
    )
    this.incoming.set(f.payload, this.offset)
    this.offset += f.payload.length
    if (this.offset === this.incoming.length) {
      const bytes = this.incoming.buffer,
        sink = this.sink
      this.incoming = undefined
      this.busy = true
      void sink
        .append(bytes)
        .then(() => {
          if (sink !== this.sink) return
          this.count += bytes.byteLength
          this.waiting = this.busy = false
          this.state = 'Streaming'
          this.pull()
        })
        .catch(() => {
          if (this.sink === sink) this.stop('Media buffer failed. Use Transfer instead.')
        })
    }
  }
  private async transmit(id: string) {
    this.busy = true
    const signal = this.abort.signal
    try {
      const raw = this.outgoing ?? (await this.worker!.run<ArrayBuffer | null>('next'))
      signal.throwIfAborted()
      this.outgoing = undefined
      if (!raw) {
        this.send({ type: 'END', id })
        this.state = 'Fully sent'
        this.worker?.stop()
        this.worker = undefined
        return
      }
      this.state = 'Streaming'
      this.send({ type: 'PART', id, size: raw.byteLength })
      const limit = this.limit()
      checked(limit >= 1024)
      for (let i = 0; i < raw.byteLength; i += limit) {
        const frame = pack(id, i, raw.slice(i, i + limit), 2)
        await drain(this.dc, signal, frame.byteLength)
        signal.throwIfAborted()
        this.dc.send(frame)
      }
      this.count += raw.byteLength
      this.busy = false
    } catch (e) {
      if (!signal.aborted) this.stop(message(e))
    }
  }
  stop(error = '', notify = true) {
    if (this.meta) {
      this.recent = this.meta.id
      if (notify && this.dc.readyState === 'open')
        try {
          this.send({ type: 'STOP', id: this.meta.id })
        } catch {
          /* channel closed */
        }
    }
    this.abort.abort()
    this.abort = new AbortController()
    this.worker?.stop()
    this.worker = undefined
    this.sink?.stop()
    this.sink = undefined
    this.meta = undefined
    this.outgoing = this.incoming = undefined
    this.busy = this.waiting = false
    this.count = 0
    this.state = ''
    this.error = error
    this.refresh()
  }
  dispose() {
    this.dc.onmessage = null
    this.stop('', false)
  }
}
