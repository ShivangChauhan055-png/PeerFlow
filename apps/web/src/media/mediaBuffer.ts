import { MiB } from '@peerflow/protocol'
import { checked } from '../utils/validation'
export const MIME = 'video/webm; codecs="vp8"'
export const supported = () =>
  typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported(MIME)
function event(target: EventTarget, type: string, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const done = (e?: Event) => {
      clearTimeout(timeout)
      target.removeEventListener(type, done)
      target.removeEventListener('error', done)
      signal.removeEventListener('abort', done)
      if (e?.type === type) resolve()
      else reject(Error('Media buffer unavailable'))
    }
    const timeout = setTimeout(done, 15000)
    target.addEventListener(type, done)
    target.addEventListener('error', done)
    signal.addEventListener('abort', done)
  })
}
export class MediaBuffer {
  source = new MediaSource()
  url = URL.createObjectURL(this.source)
  buffer?: SourceBuffer
  private segments: { end: number; size: number }[] = []
  abort = new AbortController()
  constructor(readonly video: HTMLVideoElement) {}
  async open() {
    const wait = event(this.source, 'sourceopen', this.abort.signal)
    this.video.src = this.url
    await wait
    this.buffer = this.source.addSourceBuffer(MIME)
  }
  async append(data: ArrayBuffer) {
    const b = this.buffer
    checked(b)
    const t = this.video.currentTime
    if (t > 12 && b.buffered.length && b.buffered.start(0) < t - 12) {
      b.remove(0, t - 8)
      await event(b, 'updateend', this.abort.signal)
      this.segments = this.segments.filter((s) => s.end > t - 8)
    }
    checked(
      this.segments.length < 120 &&
        this.segments.reduce((n, s) => n + s.size, data.byteLength) <= 48 * MiB,
      'Media buffer limit exceeded',
    )
    b.appendBuffer(data)
    await event(b, 'updateend', this.abort.signal)
    const end = b.buffered.length ? b.buffered.end(b.buffered.length - 1) : 0
    this.segments.push({ end, size: data.byteLength })
    checked(Number.isFinite(end) && this.ahead < 25, 'Media buffer limit exceeded')
  }
  get ahead() {
    const ranges = this.buffer?.buffered
    return ranges?.length ? ranges.end(ranges.length - 1) - this.video.currentTime : 0
  }
  finish() {
    this.source.endOfStream()
  }
  stop() {
    this.abort.abort()
    this.video.pause()
    this.video.removeAttribute('src')
    this.video.load()
    URL.revokeObjectURL(this.url)
  }
}
