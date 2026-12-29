import { HEADER, MAX_CHUNK, MiB, WINDOW } from '@peerflow/protocol'
import { checked } from '../utils/validation'
export const payloadLimit = (max?: number) => Math.min(MAX_CHUNK, (max || 16384) - HEADER)
export function credit(sent: number, ack: number, size: number, chunk: number, window = WINDOW) {
  checked(ack >= 0 && ack <= sent && sent <= size && sent - ack <= WINDOW)
  return Math.min(chunk, size - sent, window - (sent - ack))
}
export function adapt(speed: number, pressure: number) {
  const slow = pressure > 512 * 1024 || speed < 384 * 1024
  return {
    chunk: slow ? 8192 : speed > 4 * MiB ? 32768 : 16384,
    window: slow ? 256 * 1024 : Math.min(WINDOW, Math.max(512 * 1024, Math.round(speed * 0.35))),
  }
}
export function drain(dc: RTCDataChannel, signal: AbortSignal, need: number) {
  signal.throwIfAborted()
  if (dc.readyState !== 'open') throw Error('Disconnected')
  if (dc.bufferedAmount + need <= MiB) return
  dc.bufferedAmountLowThreshold = MiB / 4
  return new Promise<void>((resolve, reject) => {
    const done = () => {
      clearTimeout(timer)
      dc.removeEventListener('bufferedamountlow', done)
      dc.removeEventListener('close', done)
      signal.removeEventListener('abort', done)
      if (signal.aborted || dc.readyState !== 'open' || dc.bufferedAmount + need > MiB)
        reject(Error('Data channel stalled'))
      else resolve()
    }
    const timer = setTimeout(done, 30000)
    dc.addEventListener('bufferedamountlow', done)
    dc.addEventListener('close', done)
    signal.addEventListener('abort', done)
    if (
      dc.bufferedAmount <= dc.bufferedAmountLowThreshold ||
      dc.readyState !== 'open' ||
      signal.aborted
    )
      done()
  })
}
