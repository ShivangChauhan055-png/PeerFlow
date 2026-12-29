export function config(env: NodeJS.ProcessEnv = process.env) {
  const production = env.NODE_ENV === 'production'
  const integer = (key: string, def: number, max = 86400000) => {
    const n = Number(env[key] ?? def)
    if (!Number.isSafeInteger(n) || n < 1 || n > max) throw Error('Invalid ' + key)
    return n
  }
  const web = env.PUBLIC_WEB_URL ?? (production ? '' : 'http://localhost:5173')
  const origins = (env.ALLOWED_ORIGINS ?? web).split(',').map((s) => s.trim())
  if (
    !origins.includes(web) ||
    origins.some(
      (o) => new URL(o).origin !== o || !(production ? /^https:\/\// : /^https?:\/\//).test(o),
    )
  )
    throw Error('Configure exact web origins')
  const stun = (env.STUN_URLS ?? '').split(',').filter(Boolean)
  if (stun.some((s) => !/^stun:[a-z\d.-]+(:\d{1,5})?$/i.test(s))) throw Error('Only STUN supported')
  return {
    origins,
    web,
    stun,
    port: integer('PORT', 3001, 65535),
    idle: integer('ROOM_TTL_MS', 1800000),
    lifetime: integer('MAX_LIFETIME_MS', 14400000),
    invite: integer('INVITE_TTL_MS', 600000),
    max: integer('MAX_ROOMS', 1000, 10000),
    proxy: env.TRUST_ONE_PROXY === 'true',
    grace: integer('GRACE_MS', 90000),
  }
}
export type Config = ReturnType<typeof config>
