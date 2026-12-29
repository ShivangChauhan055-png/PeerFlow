import { createServer } from 'node:http'
import { isIP } from 'node:net'
import { Server } from 'socket.io'
import { signals, type EventName, type Reply } from '@peerflow/protocol'
import { Registry, fail } from './roomRegistry.js'
import { health } from './health.js'
import { config } from './config.js'
export function service(cfg = config()) {
  const registry = new Registry(cfg),
    app = health(cfg),
    server = createServer(app)
  function address(headers: import('node:http').IncomingHttpHeaders, remote?: string) {
    const last = headers['x-forwarded-for']?.toString().split(',').at(-1)?.trim()
    return cfg.proxy && last && isIP(last) ? last : remote || 'unknown'
  }
  const io = new Server(server, {
    serveClient: false,
    transports: ['websocket'],
    perMessageDeflate: false,
    maxHttpBufferSize: 24576,
    cors: { origin: cfg.origins },
    allowRequest(req, done) {
      const ip = address(req.headers, req.socket.remoteAddress)
      done(
        null,
        cfg.origins.includes(req.headers.origin ?? '') &&
          io.engine.clientsCount < cfg.max * 10 + 32 &&
          registry.limits.allow('connect' + ip, 90),
      )
    },
  })
  io.on('connection', (socket) => {
    socket.data.ip = address(socket.handshake.headers, socket.handshake.address)
    let busy = false
    socket.on('disconnect', () => registry.disconnect(socket))
    for (const event of Object.keys(signals) as EventName[])
      socket.on(event, async (raw: unknown, ack?: (r: Reply) => void) => {
        if (typeof ack !== 'function') return
        if (!registry.limits.allow('events' + socket.data.ip, 600, 10000)) {
          ack(fail('Slow down'))
          return
        }
        const parsed = signals[event].safeParse(raw)
        if (!parsed.success || busy) {
          ack(fail(busy ? 'Busy' : 'Invalid request'))
          return
        }
        busy = event === 'room:create' || event === 'room:join'
        try {
          ack(await registry.act(socket, event, parsed.data))
        } catch {
          ack(fail('Service busy'))
        } finally {
          busy = false
        }
      })
  })
  const timer = setInterval(() => registry.sweep(), 5000)
  timer.unref()
  return {
    app,
    server,
    registry,
    io,
    close: async () => {
      clearInterval(timer)
      await io.close()
    },
  }
}
