import {
  MAX_QUEUE,
  type Control,
  type Transfer,
  type Peer,
  type SinkKind,
} from '@peerflow/protocol'
import { openSink } from '../storage/sink'
import { checked, describe, message } from '../utils/validation'
import { Job, type State } from './job'
import { adapt } from './flowControl'
import { stage } from '../storage/opfsSink'
import { Hash } from './hash'
import { scheduleState } from './scheduler'
import { retention, discard, resume, snapshot, type PartialFile } from './checkpoint'
import { pump } from './sender'
import { flush, push } from './receiver'
export interface Wire {
  info: Peer
  ready: boolean
  binary?: RTCDataChannel
  limit: number
  mode: string
  send(m: Control): void
}
export interface Context {
  changed: () => void
  record: (j: Job) => void
  canSend: () => boolean
  tick: () => void
}
export class Engine {
  partial?: PartialFile
  suspending?: Promise<void>
  current?: Job
  pending: Job[] = []
  recent: string[] = []
  retryAt = 0
  constructor(
    public link: Wire,
    public ctx: Context,
  ) {}
  enqueue(files: File[], at = 0) {
    checked(this.pending.length + files.length <= MAX_QUEUE, 'Queue limit is 32 files per peer')
    this.pending.push(
      ...files.map((file) => {
        const j = new Job(
          describe(file),
          'Send',
          this.link.info.name,
          at ? 'Scheduled' : 'Queued',
          file,
        )
        j.at = at
        return j
      }),
    )
    this.tick()
    this.ctx.changed()
  }
  tick() {
    if (this.partial && Date.now() >= this.partial.until) this.forget()
    for (const item of this.pending) {
      if (item.expires && Date.now() > item.expires) {
        this.end(item, 'Failed', 'Recovery expired')
        continue
      }
      if (item.state === 'Scheduled')
        item.state = scheduleState(item.at, Date.now(), !document.hidden, this.link.ready)
    }
    const j = this.current
    if (j) {
      if (!j.halted && performance.now() - j.last > (j.started ? 60000 : 180000))
        this.fail(j, Error('Transfer timed out'), 'timeout')
      return
    }
    if (
      !this.link.ready ||
      !this.pending.length ||
      !this.ctx.canSend() ||
      performance.now() < this.retryAt
    )
      return
    const idx = this.pending.findIndex((x) => x.state === 'Queued')
    if (idx < 0) return
    const job = (this.current = this.pending.splice(idx, 1)[0])
    job.state = 'Offered'
    job.last = performance.now()
    try {
      this.link.send({ type: 'FILE_OFFER', file: job.meta })
    } catch (e) {
      this.fail(job, e)
    }
    this.ctx.changed()
  }
  private send = (m: Control) => this.link.send(m)
  private end(j: Job, state: State, error = '') {
    if (j.done) return
    if (j.started) j.elapsed = (performance.now() - j.started) / 1000
    if (this.partial?.id === j.id) this.forget()
    j.mode = this.link.mode
    j.state = state
    j.error = error
    j.dispose()
    if (j === this.current) this.current = undefined
    this.pending = this.pending.filter((item) => item !== j)
    this.recent = [j.id, ...this.recent.slice(0, 31)]
    this.ctx.record(j)
    this.ctx.changed()
    queueMicrotask(this.ctx.tick)
  }
  fail(
    j: Job,
    e: unknown,
    reason: 'storage' | 'timeout' | 'source' | 'protocol' | 'integrity' = 'protocol',
  ) {
    if (j.done || j.signal.aborted) return
    try {
      this.send({ type: 'ERROR', id: j.id, reason })
    } catch {
      /* closed */
    }
    this.end(j, 'Failed', message(e))
  }
  cancel(j: Job, decline = false) {
    if (j === this.current && this.link.ready)
      try {
        this.send({ type: decline ? 'REJECT' : 'CANCEL', id: j.id })
      } catch {
        /* closed */
      }
    this.end(j, decline ? 'Declined' : 'Cancelled')
  }
  forget() {
    if (this.partial) void discard(this.partial)
    this.partial = undefined
  }
  pause(j: Job) {
    if (j.state !== 'Transferring') return
    try {
      this.send({ type: j.paused ? 'RESUME' : 'PAUSE', id: j.id })
    } catch (e) {
      this.fail(j, e)
      return
    }
    j.paused = !j.paused
    j.last = performance.now()
    j.wake?.()
    this.ctx.changed()
  }
  stop(final: boolean) {
    const j = this.current
    if (final) {
      this.forget()
      void this.suspending?.then(() => this.forget())
    }
    if (!final && j?.retain && j.state === 'Transferring') {
      this.current = undefined
      if (j.direction === 'Send') {
        const retry = new Job(j.meta, 'Send', j.peer, 'Queued', j.file)
        retry.expires = Date.now() + retention
        retry.retries = j.retries + 1
        this.pending.unshift(retry)
        j.dispose()
      } else if (j.writer?.suspend && j.written) {
        const writer = j.writer
        j.writer = undefined
        j.dispose()
        this.forget()
        this.suspending = writer.suspend!(j.written)
          .then((key) => snapshot(key, this.link.info.id, j.meta, j.written))
          .then((c) => {
            this.partial = c
            if (this.current?.id === c.id && this.current.state === 'Incoming')
              this.current.checkpoint = c.offset
            this.ctx.changed()
          })
          .catch(async () => {
            await writer.abort()
            this.end(j, 'Failed', 'Could not retain partial file')
          })
      } else this.end(j, 'Failed', 'No written bytes to retain')
    } else if (j) this.end(j, 'Failed', 'Peer disconnected')
    if (final) for (const j of this.pending) this.end(j, 'Cancelled')
  }
  async accept(j: Job, method: SinkKind) {
    if (j !== this.current || j.state !== 'Incoming') return
    j.state = 'Preparing'
    j.error = ''
    this.ctx.changed()
    try {
      if (method === 'stage') await this.suspending
      const c = method === 'stage' && this.partial?.id === j.id ? this.partial : undefined
      if (j.signal.aborted) return
      if (c) {
        j.hash = new Hash()
        await resume(c, this.link.info.id, j.meta, j.hash)
        j.received = j.written = j.pressure = c.offset
        this.partial = undefined
      }
      const sink = c ? await stage(j.meta.size, c) : await openSink(method, j.meta)
      if (j.signal.aborted) {
        await sink.abort()
        return
      }
      j.writer = sink
      j.method = method
      j.retain = method === 'stage' && j.retain
      this.send({ type: 'ACCEPT', id: j.id })
      j.start()
      this.send({
        type: 'READY',
        id: j.id,
        sink: method,
        size: j.meta.size,
        offset: j.written,
        prefix: c?.hash,
        retain: j.retain,
      })
    } catch (e) {
      if (!j.done) {
        if (j.writer || j.hash) this.fail(j, e, 'storage')
        else {
          j.state = 'Incoming'
          j.error = message(e)
        }
      }
    }
    this.ctx.changed()
  }
  handle(m: Exclude<Transfer, { type: 'HELLO' }>) {
    const j = this.current
    if (m.type === 'FILE_OFFER') {
      checked(!this.recent.includes(m.file.id))
      if (j) {
        if (j.state === 'Offered' && !this.link.info.initiator) {
          j.state = 'Queued'
          this.pending.unshift(j)
        } else {
          this.send({ type: 'BUSY', id: m.file.id })
          return
        }
      }
      this.current = new Job(m.file, 'Receive', this.link.info.name, 'Incoming')
      if (this.partial?.id === m.file.id) this.current.checkpoint = this.partial.offset
      this.ctx.changed()
      return
    }
    if (!j || j.id !== m.id) {
      checked(this.recent.includes(m.id) || m.type === 'BUSY')
      return
    }
    switch (m.type) {
      case 'PAUSE':
      case 'RESUME':
        if (j.state === 'Transferring') {
          j.remotePaused = m.type === 'PAUSE'
          j.last = performance.now()
          j.wake?.()
        }
        break
      case 'BUSY':
        checked(j.state === 'Offered')
        this.current = undefined
        j.state = 'Queued'
        this.pending.unshift(j)
        this.retryAt = performance.now() + 600
        break
      case 'REJECT':
        checked(j.state === 'Offered')
        this.end(j, 'Declined')
        break
      case 'CANCEL':
        this.end(j, 'Cancelled')
        break
      case 'ERROR':
        this.end(j, 'Failed', 'Peer reported ' + m.reason + ' failure')
        break
      case 'ACCEPT':
        checked(j.state === 'Offered' && !j.accepted)
        j.accepted = true
        break
      case 'READY':
        checked(
          j.state === 'Offered' &&
            j.accepted &&
            m.size === j.meta.size &&
            m.offset <= m.size &&
            (!m.offset || (!!j.expires && !!m.prefix && m.sink === 'stage')),
        )
        j.method = m.sink
        j.retain = m.retain && m.sink === 'stage'
        void this.transmit(j, m.offset, m.prefix).catch((e) => this.fail(j, e, 'source'))
        break
      case 'ACK':
        checked(
          j.direction === 'Send' &&
            j.state === 'Transferring' &&
            m.offset > j.written &&
            m.offset <= j.sent,
        )
        j.progress(m.offset)
        Object.assign(j, adapt(j.speed, m.pressure))
        return
      case 'FINISH':
        checked(
          j.direction === 'Receive' &&
            j.state === 'Transferring' &&
            m.size === j.meta.size &&
            j.written === m.size &&
            !j.writing,
        )
        j.state = 'Saving'
        void this.finish(j, m.hash)
        break
      case 'COMPLETE':
        checked(j.direction === 'Send' && j.state === 'Verifying' && j.method === m.sink)
        this.end(j, 'Complete')
        break
      default:
        throw Error('Unexpected control')
    }
    this.ctx.changed()
  }
  private async transmit(j: Job, offset: number, prefix?: string) {
    j.state = 'Preparing'
    j.hash = new Hash()
    if (offset) {
      checked(
        (await j.hash.prefix(j.file!.slice(0, offset))) === prefix,
        'Source prefix differs. Cancel and reselect.',
      )
      j.signal.throwIfAborted()
    }
    j.sent = j.written = j.checkpoint = offset
    j.start()
    await pump(j, this.link.binary!, this.link.limit, this.send)
  }
  private async finish(j: Job, digest: string) {
    try {
      j.digest = await j.hash!.finish()
      j.signal.throwIfAborted()
      if (j.digest !== digest) {
        this.fail(j, Error('SHA-256 mismatch'), 'integrity')
        return
      }
      const saved = await j.writer!.close()
      if (j.signal.aborted) {
        await saved?.discard()
        return
      }
      j.writer = undefined
      j.saved = saved || undefined
      try {
        this.send({ type: 'COMPLETE', id: j.id, sink: j.method! })
      } finally {
        this.end(j, saved ? 'Staged' : 'Saved')
      }
    } catch (e) {
      this.fail(j, e, 'storage')
    }
  }
  frame(id: string, offset: number, chunk: Uint8Array<ArrayBuffer>) {
    const j = this.current
    if (this.recent.includes(id)) return
    checked(j && j.id === id)
    push(j, offset, chunk)
    if (!j.writing) void flush(j, this.send).catch((e) => this.fail(j, e, 'storage'))
  }
}
