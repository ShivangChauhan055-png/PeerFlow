import { useEffect, useReducer } from 'react'
import type { Credentials, Invite, Peer, Pending, Signal } from '@peerflow/protocol'
import { history as savedHistory, remember, type Entry, local } from '../storage/history'
import { catalog, restore } from '../storage/catalog'
import { Link } from '../rtc/peerConnection'
import { rpc, socket, stun } from '../rtc/signaling'
import type { Job } from '../transfer/job'
import { message } from '../utils/validation'
import { Capabilities } from './useCapabilities'
const fragment = new URLSearchParams(location.hash.slice(1))
if (location.hash) history.replaceState(null, '', location.pathname)
export class Room {
  entries: Entry[] = []
  all = false
  scheduled = ''
  secret = fragment.get('invite') || ''
  name = ''
  pin = ''
  group = false
  connected = false
  pending = false
  busy = false
  error = ''
  files: File[] = []
  auth?: Credentials
  invite?: Invite
  requests: Pending[] = []
  links = new Map<string, Link>()
  records: Job[] = []
  caps = new Capabilities()
  ice: RTCIceServer[] = []
  changed = () => {}
  target = ''
  get active() {
    return this.links.get(this.target)
  }
  get url() {
    return location.origin + '/join#invite=' + this.invite?.invite
  }
  clearHistory = async () => {
    await local('history', (s) => s.clear())
    this.entries = []
    this.changed()
  }
  record = (j: Job) => {
    if (j.saved?.key)
      void catalog(j).catch(() => {
        this.error = 'Save this download before closing the tab. Local catalog unavailable.'
      })
    void remember(j)
      .then(savedHistory)
      .then((rows) => {
        this.entries = rows
        this.changed()
      })
      .catch(() => {})
    this.records = [j, ...this.records.filter((v, i) => i < 39 || !!v.saved)]
  }
  canSend = () =>
    [...this.links.values()].filter((l) => l.engine.current?.direction === 'Send').length < 2
  tick = () => {
    for (const l of this.links.values()) l.tick()
  }
  attempt = async (fn: () => Promise<unknown>) => {
    this.error = ''
    try {
      await fn()
    } catch (e) {
      this.error = message(e)
    }
    this.changed()
  }
  peers = (list: Peer[]) => {
    if (!this.auth) return
    for (const [id, l] of this.links)
      if (!list.some((p) => p.id === id)) {
        l.stop(true)
        this.links.delete(id)
      }
    for (const p of list) {
      const old = this.links.get(p.id)
      if (old) old.update(p)
      else this.links.set(p.id, new Link(p, this, this.ice, this.caps.methods))
    }
    if (!this.active) this.target = list[0]?.id || ''
    if (this.active && this.files.length) {
      this.active.engine.enqueue(this.files)
      this.files = []
    }
    this.changed()
  }
  async enter(create: boolean, code = '') {
    if (this.busy) return
    this.busy = true
    this.changed()
    await this.attempt(async () => {
      const data = {
        name: this.name.trim() || (create ? 'Host' : 'Guest'),
        pin: this.pin || undefined,
      }
      if (create) {
        const result = await rpc('room:create', { ...data, group: this.group })
        this.auth = result.auth
        this.invite = result.invite
      } else {
        this.pending = true
        try {
          await rpc('room:join', { ...data, ...(this.secret ? { invite: this.secret } : { code }) })
        } catch (e) {
          this.pending = false
          throw e
        }
      }
      this.pin = ''
      if (create) this.secret = ''
    })
    this.busy = false
    this.changed()
  }
  decide(request: string, accept: boolean) {
    void this.attempt(async () => {
      await rpc(accept ? 'room:approve' : 'room:reject', { request })
      this.requests = this.requests.filter((r) => r.request !== request)
    })
  }
  clear = (reason = '') => {
    for (const l of this.links.values()) l.stop(true)
    this.records = this.records.filter((j) => j.saved)
    this.all = false
    this.scheduled = ''
    this.links.clear()
    this.auth = this.invite = undefined
    this.pending = false
    this.requests = []
    this.files = []
    this.pin = this.secret = ''
    this.error = reason
    this.changed()
  }
  leave() {
    if (socket.connected)
      void rpc(this.auth?.host ? 'room:close' : 'room:leave', {}).catch(() => {})
    this.clear()
  }
  init() {
    void restore()
      .then((jobs) => {
        this.records.push(...jobs)
        this.changed()
      })
      .catch(() => {})
    void savedHistory()
      .then((rows) => {
        this.entries = rows
        this.changed()
      })
      .catch(() => {})
    void this.caps.check().then(() => this.changed())
    socket.on('connect', () => {
      this.connected = !!this.auth
      this.error = ''
      this.changed()
      if (this.auth) {
        const { room, member, token } = this.auth
        void rpc('room:resume', { room, member, token })
          .then((r) => {
            if (!this.auth) return
            this.auth = r.auth
            this.requests = r.pending || []
            this.peers(r.peers || [])
          })
          .catch((e) => {
            if (socket.connected) this.clear(message(e))
          })
      } else
        void stun()
          .then((servers) => {
            this.ice = servers
          })
          .catch(() => {
            this.error = 'Network configuration unavailable. Using local candidates only.'
          })
          .finally(() => {
            this.connected = socket.connected
            this.changed()
          })
    })
    socket.on('disconnect', () => {
      this.connected = false
      if (this.pending) this.error = 'Request interrupted. Try joining again.'
      this.pending = false
      this.changed()
    })
    socket.on('connect_error', () => {
      this.error = 'Signaling unavailable. Check your network or wait for the service to wake.'
      this.changed()
    })
    socket.on('room:joined', (auth: Credentials) => {
      this.auth = auth
      this.pending = false
      this.secret = ''
      this.changed()
    })
    socket.on('room:join-request', (p: Pending) => {
      this.requests.push(p)
      this.changed()
    })
    socket.on('room:withdrawn', (id: string) => {
      this.requests = this.requests.filter((r) => r.request !== id)
      this.changed()
    })
    socket.on('room:peers', this.peers)
    socket.on('room:error', (e: string) => {
      this.pending = false
      this.error = e
      this.changed()
    })
    socket.on('room:closed', this.clear)
    for (const event of ['rtc:offer', 'rtc:answer', 'rtc:ice'])
      socket.on(
        event,
        (m: Signal & { from: string }) => void this.links.get(m.from)?.receive(event, m),
      )
    socket.connect()
    const timer = setInterval(() => {
      if (this.auth && Date.now() >= this.auth.expires) this.clear('Room expired')
      this.tick()
      if (this.auth || this.pending) this.changed()
    }, 250)
    const heart = setInterval(() => {
      if (this.auth && socket.connected)
        void rpc('room:heartbeat', {}).catch((e) => {
          if (socket.connected) this.error = message(e)
        })
    }, 20000)
    return () => {
      clearInterval(timer)
      clearInterval(heart)
      socket.removeAllListeners()
      socket.disconnect()
      this.clear()
    }
  }
}
export const room = new Room()
export function useRoom() {
  const [, refresh] = useReducer((x) => x + 1, 0)
  useEffect(() => {
    room.changed = refresh
    return room.init()
  }, [])
  return room
}
