import { config } from './config.js'
import { service } from './events.js'
const cfg = config(),
  running = service(cfg)
running.server.listen(cfg.port, '0.0.0.0', () =>
  console.log('PeerFlow signaling listening on port', cfg.port),
)
process.once('SIGTERM', () => void running.close())
