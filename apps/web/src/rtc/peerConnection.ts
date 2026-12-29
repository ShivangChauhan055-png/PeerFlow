import {
  unpack,
  VERSION,
  type Peer,
  type Control,
  type Signal,
  type SinkKind,
} from '@peerflow/protocol'
import { Stream } from '../media/stream'
import { Workspace } from './workspace'
import { Engine, type Context } from '../transfer/engine'
import { payloadLimit } from '../transfer/flowControl'
import { checked } from '../utils/validation'
import { decode, send } from './channelProtocol'
import { diagnose } from './iceDiagnostics'
import { rpc } from './signaling'
export class Link {
  stream?: Stream
  tools = new Workspace(this)
  pc?: RTCPeerConnection
  binary?: RTCDataChannel
  private control?: RTCDataChannel
  ready = false
  limit = 0
  mode = 'Unknown'
  status = 'Connecting'
  engine: Engine
  retries = 0
  private utilities = 0
  private candidates: RTCIceCandidateInit[] = []
  private hello = false
  private remote = 0
  private deadline = 0
  private statsAt = 0
  private counter = 0
  private epoch = 0
  constructor(
    public info: Peer,
    private ctx: Context,
    private servers: RTCIceServer[],
    private sinks: SinkKind[],
  ) {
    this.engine = new Engine(this, ctx)
    this.start()
  }
  get route() {
    const { pair, generation, id: to } = this.info
    return { pair, generation, to }
  }
  send(m: Control) {
    send(this.control, m, this.pc?.sctp?.maxMessageSize || 16384)
  }
  private start() {
    const pc = (this.pc = new RTCPeerConnection({ iceServers: this.servers }))
    this.status = 'Connecting'
    this.deadline = Date.now() + 30000
    this.candidates = []
    this.hello = false
    this.remote = 0
    this.mode = 'Unknown'
    const fail = () => {
      if (this.pc === pc) this.stop()
    }
    pc.onicecandidate = (e) => {
      if (this.pc === pc && e.candidate?.candidate)
        void rpc('rtc:ice', {
          ...this.route,
          candidate: e.candidate.toJSON() as RTCIceCandidateInit & { candidate: string },
        }).catch(() => {
          if (!this.ready) fail()
        })
    }
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return
      if (['closed', 'failed'].includes(pc.connectionState)) fail()
      if (pc.connectionState === 'disconnected') {
        this.status = 'Reconnecting'
        this.deadline = Date.now() + 12000
      }
      if (pc.connectionState === 'connected' && this.ready) {
        this.status = 'Connected'
        this.deadline = 0
      }
      this.ctx.changed()
    }
    const attach = (dc: RTCDataChannel) => {
      if (this.pc !== pc) return
      if (dc.label === 'control' && !this.control) this.control = dc
      else if (dc.label === 'files' && !this.binary) this.binary = dc
      else if (dc.label === 'media' && !this.stream)
        this.stream = new Stream(dc, () => this.limit, this.ctx.changed)
      else return fail()
      dc.binaryType = 'arraybuffer'
      dc.onopen = () => this.handshake(pc)
      dc.onclose = dc.onerror = fail
      if (dc.label === 'media') return
      dc.onmessage = (e) => {
        if (this.pc !== pc) return
        try {
          if (dc === this.control) {
            const now = performance.now()
            if (now - this.epoch > 1000) {
              this.epoch = now
              this.counter = 0
              this.utilities = 0
            }
            checked(++this.counter < 4096)
            const m = decode(e.data)
            if (m.type === 'HELLO') {
              checked(!this.remote)
              this.remote = m.chunk
              this.handshake(pc)
            } else {
              checked(this.ready)
              if (
                m.type === 'TEXT' ||
                m.type === 'PUBLISH' ||
                m.type === 'REQUEST' ||
                m.type === 'WITHDRAW' ||
                m.type === 'DENY'
              ) {
                checked(++this.utilities <= 48)
                this.tools.handle(m)
                this.ctx.changed()
              } else
                this.engine.handle(
                  m as Exclude<import('@peerflow/protocol').Transfer, { type: 'HELLO' }>,
                )
            }
          } else {
            checked(this.ready)
            const frame = unpack(e.data)
            checked(frame.payload.length <= this.limit)
            this.engine.frame(frame.id, frame.offset, frame.payload)
          }
        } catch {
          if (this.pc === pc) this.stop(false, 'Invalid peer data')
        }
      }
    }
    if (this.info.initiator) {
      attach(pc.createDataChannel('control'))
      attach(pc.createDataChannel('files'))
      attach(pc.createDataChannel('media'))
      void pc
        .setLocalDescription()
        .then(() => {
          if (this.pc === pc)
            return rpc('rtc:offer', { ...this.route, sdp: pc.localDescription!.sdp })
        })
        .catch(fail)
    } else
      pc.ondatachannel = (e) => {
        attach(e.channel)
        this.handshake(pc)
      }
  }
  private handshake(pc: RTCPeerConnection) {
    if (pc !== this.pc || this.binary?.readyState !== 'open' || this.control?.readyState !== 'open')
      return
    try {
      if (!this.hello) {
        this.limit = payloadLimit(pc.sctp?.maxMessageSize)
        checked(this.limit >= 1024)
        this.hello = true
        this.send({ type: 'HELLO', version: VERSION, chunk: this.limit, sinks: this.sinks })
      }
      if (this.remote && !this.ready) {
        this.limit = Math.min(this.limit, this.remote)
        this.deadline = 0
        this.ready = true
        this.status = 'Connected'
        this.ctx.changed()
        this.engine.tick()
      }
    } catch {
      this.stop()
    }
  }
  async receive(event: string, m: Signal) {
    const pc = this.pc
    if (!pc || m.pair !== this.info.pair || m.generation !== this.info.generation) return
    try {
      if ('candidate' in m) {
        if (!pc.remoteDescription) {
          checked(this.candidates.length < 100)
          this.candidates.push(m.candidate)
        } else await pc.addIceCandidate(m.candidate)
      } else {
        const offer = event === 'rtc:offer'
        await pc.setRemoteDescription({ type: offer ? 'offer' : 'answer', sdp: m.sdp })
        for (const item of this.candidates.splice(0)) await pc.addIceCandidate(item)
        if (offer && this.pc === pc) {
          await pc.setLocalDescription()
          if (this.pc === pc)
            await rpc('rtc:answer', { ...this.route, sdp: pc.localDescription!.sdp })
        }
      }
    } catch {
      if (pc === this.pc) this.stop()
    }
  }
  update(peer: Peer) {
    const restart = peer.generation !== this.info.generation
    this.info = peer
    if (restart) {
      this.retries++
      this.stop()
      this.start()
    }
  }
  tick() {
    const pc = this.pc
    if (pc && this.deadline && Date.now() > this.deadline) this.stop()
    if (pc && this.ready && Date.now() > this.statsAt) {
      this.statsAt = Date.now() + 4000
      void diagnose(pc)
        .then((mode) => {
          if (this.pc === pc) this.mode = mode
        })
        .catch(() => {})
    }
    if (this.ready) this.stream?.tick()
    this.tools.expire()
    this.engine.tick()
  }
  stop(final = false, status = 'Disconnected') {
    const pc = this.pc
    this.pc = undefined
    this.status = status
    this.ready = false
    this.control = this.binary = undefined
    pc?.close()
    this.stream?.dispose()
    this.stream = undefined
    this.tools = new Workspace(this)
    this.engine.stop(final)
    this.ctx.changed()
  }
}
