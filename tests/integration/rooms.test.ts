import { it, expect, beforeEach, afterEach } from 'vitest'
import request from 'supertest'
import { io, type Socket } from 'socket.io-client'
import { service } from '../../apps/signaling/src/events'
import { config } from '../../apps/signaling/src/config'
import type { Credentials, Peer, Pending, Reply } from '@peerflow/protocol'
let app: ReturnType<typeof service>, url: string
const clients: Socket[] = []
beforeEach(async () => {
  app = service(config({}))
  await new Promise<void>((ok) => app.server.listen(0, '127.0.0.1', ok))
  url = 'http://127.0.0.1:' + (app.server.address() as { port: number }).port
})
afterEach(async () => {
  for (const s of clients.splice(0)) s.disconnect()
  await app.close()
})
function next<T = unknown>(s: Socket, event: string) {
  return new Promise<T>((ok) => s.once(event, ok))
}
async function open(origin = 'http://localhost:5173') {
  const s = io(url, {
    transports: ['websocket'],
    extraHeaders: { Origin: origin },
    reconnection: false,
  })
  clients.push(s)
  await next(s, origin.includes('evil') ? 'connect_error' : 'connect')
  return s
}
async function call(s: Socket, event: string, data: unknown = {}) {
  const reply = (await s.timeout(2000).emitWithAck(event, data)) as Reply
  return reply.ok ? reply : { ok: false, error: reply.error, auth: undefined, invite: undefined }
}
async function pair() {
  const [a, b] = await Promise.all([open(), open()])
  const room = await call(a, 'room:create', { name: 'A', group: true, pin: '1234' }),
    code = room.invite!.code
  const req = next<Pending>(a, 'room:join-request')
  expect((await call(b, 'room:join', { name: 'B', code, pin: '1234' })).ok).toBe(true)
  const joined = next<Credentials>(b, 'room:joined'),
    list = next<Peer[]>(a, 'room:peers'),
    p = await req
  expect((await call(a, 'room:approve', { request: p.request })).ok).toBe(true)
  const peer = (await list)[0]
  return {
    a,
    b,
    room,
    auth: await joined,
    p,
    route: { pair: peer.pair, generation: 1, to: peer.id },
  }
}
it('only exposes public config and accepts explicitly allowed origins', async () => {
  await request(app.app).get('/healthz').expect(200, { ok: true, version: 1 })
  await request(app.app).get('/api/config').set('Origin', 'https://evil.test').expect(403)
  await request(app.app).post('/upload').expect(404)
  expect((await open('https://evil.test')).connected).toBe(false)
})
it('enforces PIN, pending guest isolation, rejection, rotation and revocation', async () => {
  const a = await open(),
    b = await open(),
    r = await call(a, 'room:create', { name: 'A', group: false, pin: '1234' })
  const join = { name: 'B', invite: r.invite!.invite, pin: '1234' }
  expect((await call(b, 'room:join', { ...join, pin: '5432' })).ok).toBe(false)
  const pending = next<Pending>(a, 'room:join-request')
  expect((await call(b, 'room:join', join)).ok).toBe(true)
  const { request } = await pending
  expect((await call(b, 'room:approve', { request })).ok).toBe(false)
  expect((await call(a, 'room:reject', { request })).ok).toBe(true)
  const rotated = await call(a, 'room:rotate-invite')
  expect((await call(b, 'room:join', join)).ok).toBe(false)
  await call(a, 'room:revoke')
  expect((await call(b, 'room:join', { ...join, invite: rotated.invite!.invite })).ok).toBe(false)
})
it('requires exact role, pair, generation and socket ownership', async () => {
  const { a, b, p, route, room } = await pair(),
    c = await open()
  const offer = { ...route, sdp: 'v=0' }
  for (const [s, event, data] of [
    [a, 'room:approve', { request: p.request }],
    [b, 'room:close', {}],
    [c, 'rtc:offer', offer],
    [a, 'rtc:offer', { ...offer, from: room.auth!.member }],
    [b, 'rtc:offer', { ...offer, to: room.auth!.member }],
    [a, 'room:kick', { to: 'x' }],
  ] as const)
    expect((await call(s, event, data)).ok).toBe(false)
  const got = next(b, 'rtc:offer')
  expect((await call(a, 'rtc:offer', offer)).ok).toBe(true)
  expect(await got).toMatchObject({ from: room.auth!.member })
  expect((await call(b, 'room:heartbeat')).ok).toBe(true)
  await call(a, 'rtc:restart', route)
  expect((await call(a, 'rtc:offer', offer)).ok).toBe(false)
  await call(a, 'room:kick', { to: route.to })
  expect((await call(b, 'room:heartbeat')).ok).toBe(false)
})
it('rotates reconnect proofs, expires rooms, fails closed on state loss', async () => {
  const { b, auth } = await pair(),
    c = await open(),
    d = await open()
  b.disconnect()
  const resume = { room: auth.room, member: auth.member, token: auth.token }
  const rebound = await call(c, 'room:resume', resume)
  expect(rebound.ok).toBe(true)
  expect((await call(d, 'room:resume', resume)).ok).toBe(false)
  app.registry.sweep(Date.now() + 86400000)
  expect(app.registry.rooms.size).toBe(0)
  expect((await call(d, 'room:resume', { ...resume, token: rebound.auth!.token })).ok).toBe(false)
})
it('rate limits guessing and expires invites', async () => {
  const a = await open(),
    b = await open(),
    r = await call(a, 'room:create', { name: 'A', group: false })
  app.registry.sweep(Date.now() + 601000)
  expect(app.registry.codes.size).toBe(0)
  for (let i = 0; i < 25; i++) await call(b, 'room:join', { name: 'B', code: r.invite!.code })
  expect(await call(b, 'room:join', { name: 'B', code: '000000' })).toMatchObject({
    error: expect.stringContaining('Too many'),
  })
})
it('admits at most three guests across simultaneous joins and isolates the fourth', async () => {
  const [a, ...guests] = await Promise.all(Array.from({ length: 5 }, () => open()))
  const r = await call(a, 'room:create', { name: 'Host', group: true })
  const requests: Pending[] = []
  a.on('room:join-request', (p) => requests.push(p))
  await Promise.all(
    guests.map((s, i) => call(s, 'room:join', { code: r.invite!.code, name: 'P' + i })),
  )
  await expect.poll(() => requests.length).toBe(4)
  const outcomes = []
  for (const p of requests)
    outcomes.push((await call(a, 'room:approve', { request: p.request })).ok)
  expect(outcomes).toEqual([true, true, true, false])
  expect(app.registry.rooms.get(r.auth!.room)!.pairs.size).toBe(6)
  await call(a, 'room:close')
  expect(app.registry.rooms.size).toBe(0)
})
it('loses volatile authorization across an actual server restart', async () => {
  const { auth } = await pair()
  await app.close()
  app = service(config({}))
  await new Promise<void>((ok) => app.server.listen(0, '127.0.0.1', ok))
  url = 'http://127.0.0.1:' + (app.server.address() as { port: number }).port
  const c = await open()
  const { room, member, token } = auth
  expect((await call(c, 'room:resume', { room, member, token })).ok).toBe(false)
})
it('rejects insecure production origins and hidden relays', () => {
  expect(() => config({ NODE_ENV: 'production', PUBLIC_WEB_URL: 'http://host.test' })).toThrow()
  expect(() => config({ STUN_URLS: 'turn:host.test' })).toThrow()
  expect(config({ NODE_ENV: 'production', PUBLIC_WEB_URL: 'https://host.test' }).web).toBe(
    'https://host.test',
  )
})
