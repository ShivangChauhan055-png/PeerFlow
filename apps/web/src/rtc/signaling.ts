import { io } from 'socket.io-client'
import type { EventName, Payload, Reply } from '@peerflow/protocol'
const endpoint = import.meta.env.VITE_SIGNALING_URL || 'http://localhost:3001'
export const socket = io(endpoint, {
  autoConnect: false,
  transports: ['websocket'],
  reconnectionDelayMax: 5000,
})
export async function rpc<K extends EventName>(event: K, payload: Payload<K>) {
  if (!socket.connected) throw Error('Signaling unavailable. Reconnecting…')
  const reply = (await socket.timeout(12000).emitWithAck(event, payload)) as Reply
  if (!reply.ok) throw Error(reply.error)
  return reply
}
export async function stun() {
  const response = await fetch(endpoint + '/api/config', { signal: AbortSignal.timeout(5000) })
  if (!response.ok) throw Error('Check signaling origin configuration')
  const data = await response.json()
  return (data.stun as string[]).filter((s) => s.startsWith('stun:')).map((url) => ({ urls: url }))
}
