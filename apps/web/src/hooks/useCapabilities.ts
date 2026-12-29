import { choices } from '../storage/sink'
import { probe } from '../storage/opfsSink'
export class Capabilities {
  available = 0
  tested = false
  get methods() {
    return choices(0, this.available)
  }
  async check() {
    try {
      this.available = await probe()
    } catch {
      this.available = 0
    } finally {
      this.tested = true
    }
  }
}
