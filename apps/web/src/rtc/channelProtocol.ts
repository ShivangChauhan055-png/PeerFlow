import { control, MAX_CONTROL, utf8, type Control } from '@peerflow/protocol'
import { checked } from '../utils/validation'
export function decode(raw: unknown) {
  checked(typeof raw === 'string' && raw.length <= MAX_CONTROL && utf8(raw) <= MAX_CONTROL)
  return control.parse(JSON.parse(raw))
}
export function send(c: RTCDataChannel | undefined, msg: Control, max = MAX_CONTROL) {
  const raw = JSON.stringify(msg)
  checked(
    utf8(raw) <= Math.min(max, MAX_CONTROL),
    'Message too large for this connection. Send a shorter text.',
  )
  checked(
    c?.readyState === 'open' && c.bufferedAmount < 262144 && utf8(raw) <= MAX_CONTROL,
    'Control channel unavailable',
  )
  c.send(raw)
}
