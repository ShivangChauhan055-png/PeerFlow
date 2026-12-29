export class Limiter {
  private data = new Map<string, { count: number; until: number }>()
  allow(key: string, max: number, span = 60000, now = Date.now()) {
    let bucket = this.data.get(key)
    if (!bucket || bucket.until <= now) {
      if (!bucket && this.data.size >= 30000) return false
      this.data.set(key, (bucket = { count: 0, until: now + span }))
    }
    return ++bucket.count <= max
  }
  sweep(now = Date.now()) {
    for (const [k, v] of this.data) if (v.until <= now) this.data.delete(k)
  }
}
