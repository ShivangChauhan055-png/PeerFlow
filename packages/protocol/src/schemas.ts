import { z } from 'zod'
import { VERSION, MAX_FILE, safeName, utf8 } from './constants.js'
export const id = z.string().regex(/^[a-f0-9]{32}$/),
  secret = z.string().regex(/^[A-Za-z0-9_-]{43}$/)
const name = z
    .string()
    .trim()
    .min(1)
    .max(32)
    .regex(/^[^\p{Cc}\p{Cf}<>]+$/u),
  pin = z
    .string()
    .regex(/^\d{4,10}$/)
    .optional()
const offset = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
export const route = { to: id, pair: id, generation: z.number().int().positive() }
const empty = z.strictObject({}),
  request = z.strictObject({ request: id })
export const signals = {
  'room:create': z.strictObject({ name, pin, group: z.boolean() }),
  'room:join': z
    .strictObject({
      name,
      pin,
      invite: secret.optional(),
      code: z
        .string()
        .regex(/^\d{6}$/)
        .optional(),
    })
    .refine((v) => !!v.invite !== !!v.code),
  'room:approve': request,
  'room:reject': request,
  'room:rotate-invite': empty,
  'room:revoke': empty,
  'room:resume': z.strictObject({ room: id, member: id, token: secret }),
  'room:kick': z.strictObject({ to: id }),
  'room:close': empty,
  'room:leave': empty,
  'room:heartbeat': empty,
  'rtc:restart': z.strictObject(route),
  'rtc:offer': z.strictObject({ ...route, sdp: z.string().startsWith('v=0').max(16384) }),
  'rtc:answer': z.strictObject({ ...route, sdp: z.string().startsWith('v=0').max(16384) }),
  'rtc:ice': z.strictObject({
    ...route,
    candidate: z.strictObject({
      candidate: z.string().startsWith('candidate:').max(2048),
      sdpMid: z.string().max(64).nullable().optional(),
      sdpMLineIndex: z.number().int().min(0).max(64).nullable().optional(),
      usernameFragment: z.string().max(256).nullable().optional(),
    }),
  }),
}
export const file = z.strictObject({
  id,
  name: z
    .string()
    .min(1)
    .max(200)
    .refine((n) => safeName(n) === n),
  size: offset.max(MAX_FILE),
  mime: z
    .string()
    .max(128)
    .regex(/^[ -~]*$/),
  modified: offset,
})
export const sink = z.enum(['disk', 'stage', 'memory'])
export const digest = z.string().regex(/^[a-f0-9]{64}$/)
export const utility = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('TEXT'),
    value: z
      .string()
      .min(1)
      .max(65536)
      .refine((s) => utf8(s) <= 65536),
  }),
  z.strictObject({ type: z.literal('PUBLISH'), file }),
  ...(['WITHDRAW', 'REQUEST', 'DENY'] as const).map((type) =>
    z.strictObject({ type: z.literal(type), id }),
  ),
])
export const transfers = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('HELLO'),
    version: z.literal(VERSION),
    chunk: z.number().int().min(1024).max(32768),
    sinks: z.array(sink).max(3),
  }),
  z.strictObject({ type: z.literal('FILE_OFFER'), file }),
  ...(['ACCEPT', 'REJECT', 'CANCEL', 'PAUSE', 'RESUME', 'BUSY'] as const).map((type) =>
    z.strictObject({ type: z.literal(type), id }),
  ),
  z.strictObject({
    type: z.literal('READY'),
    id,
    sink,
    size: offset,
    offset,
    prefix: digest.optional(),
    retain: z.boolean(),
  }),
  z.strictObject({ type: z.literal('ACK'), id, offset, pressure: offset.max(2097152) }),
  z.strictObject({ type: z.literal('FINISH'), id, size: offset, hash: digest }),
  z.strictObject({ type: z.literal('COMPLETE'), id, sink }),
  z.strictObject({
    type: z.literal('ERROR'),
    id,
    reason: z.enum(['storage', 'integrity', 'timeout', 'protocol', 'source']),
  }),
])
export const control = z.union([transfers, utility])
