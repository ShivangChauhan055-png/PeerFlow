import type { Metadata, SinkKind } from '@peerflow/protocol'
import { Hash } from './hash'
import type { Saved, Sink } from '../storage/sink'
export type State =
  | 'Scheduled'
  | 'Missed'
  | 'Queued'
  | 'Offered'
  | 'Incoming'
  | 'Preparing'
  | 'Transferring'
  | 'Verifying'
  | 'Saving'
  | 'Staged'
  | 'Complete'
  | 'Saved'
  | 'Failed'
  | 'Cancelled'
  | 'Declined'
export class Job {
  hash?: Hash
  digest = ''
  retain = false
  checkpoint = 0
  paused = false
  remotePaused = false
  mode = 'Unknown'
  retries = 0
  at = 0
  expires = 0
  window = 512 * 1024
  chunk = 16384
  samples: number[] = []
  get halted() {
    return this.paused || this.remotePaused
  }
  sent = 0
  written = 0
  received = 0
  pressure = 0
  speed = 0
  started = 0
  elapsed = 0
  last = performance.now()
  sample = 0
  prior = 0
  error = ''
  accepted = false
  method?: SinkKind
  writer?: Sink
  saved?: Saved
  abort = new AbortController()
  queue: Uint8Array<ArrayBuffer>[] = []
  writing = false
  wake?: () => void
  constructor(
    public meta: Metadata,
    public direction: 'Send' | 'Receive',
    public peer: string,
    public state: State,
    public file?: File,
  ) {}
  get id() {
    return this.meta.id
  }
  get done() {
    return ['Staged', 'Complete', 'Saved', 'Failed', 'Cancelled', 'Declined'].includes(this.state)
  }
  get signal() {
    return this.abort.signal
  }
  start() {
    this.hash ??= new Hash()
    this.prior = this.written
    this.started = this.last = this.sample = performance.now()
    this.state = 'Transferring'
  }
  progress(n: number) {
    this.written = n
    this.last = performance.now()
    const dt = this.last - this.sample
    if (dt >= 250 || n === this.meta.size) {
      const rate = (1000 * (n - this.prior)) / Math.max(1, dt)
      this.speed = this.speed ? 0.7 * this.speed + 0.3 * rate : rate
      this.sample = this.last
      this.prior = n
      this.elapsed = (this.last - this.started) / 1000
      this.samples.push(this.speed)
      if (this.samples.length > 60) this.samples.shift()
    }
    this.wake?.()
  }
  wait() {
    return new Promise<void>((ok) => {
      this.wake = () => {
        this.wake = undefined
        ok()
      }
    })
  }
  dispose() {
    this.hash?.stop()
    this.hash = undefined
    this.abort.abort()
    this.wake?.()
    this.queue.length = 0
    this.file = undefined
    if (this.writer) void this.writer.abort()
    this.writer = undefined
  }
}
