import type { z } from 'zod'
import type { control, utility, transfers, file, signals, sink } from './schemas.js'
export type EventName = keyof typeof signals
export type Payload<K extends EventName> = z.infer<(typeof signals)[K]>
export type Signal = Payload<'rtc:offer'> | Payload<'rtc:ice'>
export type Utility = z.infer<typeof utility>
export type Transfer = z.infer<typeof transfers>
export type Control = z.infer<typeof control>
export type Metadata = z.infer<typeof file>
export type SinkKind = z.infer<typeof sink>
export type Credentials = {
  room: string
  member: string
  token: string
  host: boolean
  group: boolean
  expires: number
}
export type Invite = { invite: string; code: string; until: number }
export type Peer = {
  id: string
  name: string
  online: boolean
  host: boolean
  pair: string
  generation: number
  initiator: boolean
}
export type Pending = { name: string; request: string; until: number }
export type Reply =
  | { ok: false; error: string }
  | { ok: true; auth?: Credentials; invite?: Invite; pending?: Pending[]; peers?: Peer[] }
