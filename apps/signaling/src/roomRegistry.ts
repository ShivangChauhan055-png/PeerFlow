import { timingSafeEqual } from 'node:crypto'
import type { Socket } from 'socket.io'
import type { Credentials, EventName, Payload, Peer, Pending, Reply } from '@peerflow/protocol'
import { code, hash, matches, pinHash, token, uid } from './auth.js'
import type { Config } from './config.js'
import { Limiter } from './rateLimiter.js'
type Member = { id: string; name: string; proof: string; socket?: Socket; offline: number }
type Pair = {
  id: string
  a: string
  b: string
  generation: number
  state: 'new' | 'offered' | 'answered'
}
type Room = {
  id: string
  host: string
  group: boolean
  expires: number
  last: number
  pin?: Buffer
  salt: string
  code: string
  proof: string
  until: number
  members: Map<string, Member>
  pending: Map<string, Pending & { socket: Socket }>
  pairs: Map<string, Pair>
}
export const fail = (error: string): Reply => ({ ok: false, error })
const ok: Reply = { ok: true }
export class Registry {
  rooms = new Map<string, Room>()
  codes = new Map<string, Room>()
  invites = new Map<string, Room>()
  limits = new Limiter()
  constructor(readonly cfg: Config) {}
  revoke(r: Room) {
    this.codes.delete(r.code)
    this.invites.delete(r.proof)
    r.code = r.proof = ''
    r.until = 0
    for (const key of r.pending.keys()) this.reject(r, key, 'Invitation expired')
  }
  rotate(r: Room) {
    this.revoke(r)
    const invite = token()
    r.code = code(this.codes)
    r.proof = hash(invite)
    r.until = Math.min(Date.now() + this.cfg.invite, r.expires)
    this.codes.set(r.code, r)
    this.invites.set(r.proof, r)
    return { invite, code: r.code, until: r.until }
  }
  bind(r: Room, m: Member, s: Socket): Credentials {
    const raw = token()
    m.proof = hash(raw)
    m.socket = s
    m.offline = 0
    s.data.room = r.id
    s.data.member = m.id
    s.data.request = undefined
    r.last = Date.now()
    return {
      room: r.id,
      member: m.id,
      token: raw,
      host: m.id === r.host,
      group: r.group,
      expires: r.expires,
    }
  }
  peers(r: Room, m: Member): Peer[] {
    return [...r.pairs.values()]
      .filter((p) => p.a === m.id || p.b === m.id)
      .map((p) => {
        const other = r.members.get(p.a === m.id ? p.b : p.a)!
        return {
          id: other.id,
          name: other.name,
          host: other.id === r.host,
          online: !!other.socket,
          pair: p.id,
          generation: p.generation,
          initiator: p.a === m.id,
        }
      })
  }
  broadcast(r: Room) {
    for (const m of r.members.values()) m.socket?.emit('room:peers', this.peers(r, m))
  }
  reject(r: Room, key: string, error: string) {
    const p = r.pending.get(key)
    if (!p) return
    r.pending.delete(key)
    p.socket.data.room = p.socket.data.request = undefined
    p.socket.emit('room:error', error)
    r.members.get(r.host)?.socket?.emit('room:withdrawn', key)
  }
  remove(r: Room, m: Member, reason: string) {
    if (m.socket) {
      m.socket.data.room = m.socket.data.member = undefined
      m.socket.emit('room:closed', reason)
    }
    r.members.delete(m.id)
    for (const [k, p] of r.pairs) if (p.a === m.id || p.b === m.id) r.pairs.delete(k)
    if (m.id === r.host) {
      this.revoke(r)
      this.rooms.delete(r.id)
      for (const other of r.members.values()) this.remove(r, other, reason)
    } else this.broadcast(r)
  }
  disconnect(s: Socket) {
    const r = this.rooms.get(s.data.room)
    if (!r) return
    if (s.data.request) return this.reject(r, s.data.request, 'Disconnected')
    const m = r.members.get(s.data.member)
    if (m?.socket === s) {
      m.socket = undefined
      m.offline = Date.now()
      this.broadcast(r)
    }
  }
  expired(r: Room, now = Date.now()) {
    return now >= r.expires || now - r.last >= this.cfg.idle
  }
  sweep(now = Date.now()) {
    this.limits.sweep(now)
    for (const r of this.rooms.values()) {
      if (this.expired(r, now)) {
        this.remove(r, r.members.get(r.host)!, 'Room expired')
        continue
      }
      if (r.until && r.until <= now) this.revoke(r)
      for (const [key, p] of r.pending) if (p.until <= now) this.reject(r, key, 'Request expired')
      for (const m of r.members.values())
        if (!m.socket && now - m.offline >= this.cfg.grace) this.remove(r, m, 'Connection expired')
    }
  }
  async act(s: Socket, event: EventName, data: Payload<EventName>): Promise<Reply> {
    const now = Date.now(),
      ip = s.data.ip,
      free = () => s.connected && !s.data.room
    if (event === 'room:create') {
      const d = data as Payload<'room:create'>
      if (!free() || this.rooms.size >= this.cfg.max || !this.limits.allow('create' + ip, 15))
        return fail('Room limit reached')
      const salt = uid(),
        pin = d.pin ? await pinHash(d.pin, salt) : undefined
      if (!free() || this.rooms.size >= this.cfg.max) return fail('Busy')
      const m = { id: uid(), name: d.name, proof: '', offline: 0 }
      const r: Room = {
        id: uid(),
        host: m.id,
        group: d.group,
        expires: now + this.cfg.lifetime,
        last: now,
        pin,
        salt,
        code: '',
        proof: '',
        until: 0,
        members: new Map([[m.id, m]]),
        pairs: new Map(),
        pending: new Map(),
      }
      const invite = this.rotate(r)
      this.rooms.set(r.id, r)
      return { ok: true, auth: this.bind(r, m, s), invite }
    }
    if (event === 'room:join') {
      const d = data as Payload<'room:join'>
      if (!free() || !this.limits.allow('join' + ip, 24))
        return fail('Too many requests. Wait one minute.')
      const r = d.code ? this.codes.get(d.code) : this.invites.get(hash(d.invite!))
      const invalid = fail('Check invitation and PIN. The invite may have expired.')
      if (!r || !this.limits.allow('try' + r.id, 20)) return invalid
      const proof = r.proof
      const valid = () =>
        free() &&
        proof === r.proof &&
        !this.expired(r) &&
        Date.now() < r.until &&
        r.pending.size < 6 &&
        r.members.size < (r.group ? 4 : 2) &&
        r.members.get(r.host)?.socket
      if (
        !valid() ||
        (r.pin && (!d.pin || !timingSafeEqual(r.pin, await pinHash(d.pin, r.salt)))) ||
        !valid()
      )
        return invalid
      const p = { name: d.name, request: uid(), until: Math.min(Date.now() + 60000, r.until) }
      r.pending.set(p.request, { ...p, socket: s })
      s.data.room = r.id
      s.data.request = p.request
      r.members.get(r.host)!.socket!.emit('room:join-request', p)
      return ok
    }
    if (event === 'room:resume') {
      const d = data as Payload<'room:resume'>,
        r = this.rooms.get(d.room),
        m = r?.members.get(d.member)
      if (
        !free() ||
        !r ||
        !m ||
        this.expired(r) ||
        !matches(d.token, m.proof) ||
        (m.offline && now - m.offline >= this.cfg.grace)
      )
        return fail('Session unavailable. Create or join a new room.')
      if (m.socket) {
        m.socket.data.room = undefined
        m.socket.emit('room:closed', 'Reconnected elsewhere')
      }
      const auth = this.bind(r, m, s)
      this.broadcast(r)
      return {
        ok: true,
        auth,
        peers: this.peers(r, m),
        pending:
          m.id === r.host
            ? [...r.pending.values()].map(({ request, name, until }) => ({ request, name, until }))
            : [],
      }
    }
    const r = this.rooms.get(s.data.room),
      m = r?.members.get(s.data.member)
    if (r && s.data.request && event === 'room:leave') {
      this.reject(r, s.data.request, 'Request cancelled')
      return ok
    }
    if (!r || !m || m.socket !== s || this.expired(r)) return fail('Unauthorized')
    if (event === 'room:leave') {
      this.remove(r, m, 'Room closed')
      return ok
    }
    if (event === 'room:heartbeat') {
      r.last = now
      return ok
    }
    if (event.startsWith('rtc:')) {
      const d = data as Payload<'rtc:offer'> | Payload<'rtc:ice'> | Payload<'rtc:restart'>,
        p = r.pairs.get(d.pair),
        target = r.members.get(d.to)
      if (
        !p ||
        !target?.socket ||
        p.generation !== d.generation ||
        !((p.a === m.id && p.b === d.to) || (p.b === m.id && p.a === d.to))
      )
        return fail('Peer unavailable')
      if (event === 'rtc:restart') {
        if (!this.limits.allow('retry' + p.id, 8)) return fail('Wait before retrying')
        p.generation++
        p.state = 'new'
        this.broadcast(r)
        return ok
      }
      if (event === 'rtc:offer') {
        if (m.id !== p.a || p.state !== 'new') return fail('Invalid offer')
        p.state = 'offered'
      }
      if (event === 'rtc:answer') {
        if (m.id !== p.b || p.state !== 'offered') return fail('Invalid answer')
        p.state = 'answered'
      }
      target.socket.emit(event, { ...d, from: m.id })
      r.last = now
      return ok
    }
    if (m.id !== r.host) return fail('Host only')
    if (event === 'room:close') {
      this.remove(r, m, 'Room closed')
      return ok
    }
    if (event === 'room:rotate-invite') return { ok: true, invite: this.rotate(r) }
    if (event === 'room:revoke') {
      this.revoke(r)
      return ok
    }
    if (event === 'room:kick') {
      const other = r.members.get((data as Payload<'room:kick'>).to)
      if (!other || other === m) return fail('Unknown guest')
      this.remove(r, other, 'Removed by host')
      return ok
    }
    const key = (data as Payload<'room:approve'>).request,
      p = r.pending.get(key)
    if (!p || p.until <= now || !p.socket.connected) return fail('Request expired')
    if (event === 'room:reject') {
      this.reject(r, key, 'Host declined')
      return ok
    }
    if (event !== 'room:approve' || r.members.size >= (r.group ? 4 : 2)) return fail('Room full')
    r.pending.delete(key)
    const guest = { id: uid(), name: p.name, proof: '', offline: 0 }
    for (const existing of r.members.values()) {
      const pair = uid()
      r.pairs.set(pair, { id: pair, a: existing.id, b: guest.id, generation: 1, state: 'new' })
    }
    r.members.set(guest.id, guest)
    p.socket.emit('room:joined', this.bind(r, guest, p.socket))
    if (r.members.size === (r.group ? 4 : 2))
      for (const k of r.pending.keys()) this.reject(r, k, 'Room full')
    this.broadcast(r)
    return ok
  }
}
