import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
export const uid = () => randomBytes(16).toString('hex'),
  token = () => randomBytes(32).toString('base64url'),
  hash = (s: string) => createHash('sha256').update(s).digest('hex')
export const matches = (raw: string, stored: string) =>
  timingSafeEqual(Buffer.from(hash(raw)), Buffer.from(stored))
export function code(used: Map<string, unknown>, draw = () => randomInt(1000000)) {
  for (let i = 0; i < 100; i++) {
    const value = String(draw()).padStart(6, '0')
    if (!used.has(value)) return value
  }
  throw Error('Busy')
}
const derive = promisify(scrypt)
let pending = 0
export async function pinHash(pin: string, salt: string) {
  if (pending >= 8) throw Error('Busy')
  pending++
  try {
    return (await derive(pin, salt, 32)) as Buffer
  } finally {
    pending--
  }
}
