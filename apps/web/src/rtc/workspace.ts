import { utility, type Metadata, type Utility } from '@peerflow/protocol'
import { checked, describe } from '../utils/validation'
import type { Link } from './peerConnection'
type Item = { meta: Metadata; until: number; requested: boolean }
export class Workspace {
  mine = new Map<string, Item & { file: File }>()
  theirs = new Map<string, Item>()
  received = ''
  notice = ''
  constructor(private link: Link) {}
  text(value: string) {
    checked(utility.safeParse({ type: 'TEXT', value }).success, 'Enter text up to 64 KiB.')
    this.link.send({ type: 'TEXT', value })
  }
  publish(files: File[]) {
    checked(files.length + this.mine.size <= 12, 'Basket limit is 12 items.')
    for (const file of files) {
      const meta = describe(file)
      this.link.send({ type: 'PUBLISH', file: meta })
      this.mine.set(meta.id, { meta, file, until: Date.now() + 600000, requested: false })
    }
  }
  withdraw(id: string) {
    this.mine.delete(id)
    this.link.send({ type: 'WITHDRAW', id })
  }
  expire() {
    for (const [id, item] of this.mine)
      if (item.until <= Date.now()) {
        try {
          this.withdraw(id)
        } catch {
          this.mine.delete(id)
        }
      }
    for (const [id, item] of this.theirs) if (item.until <= Date.now()) this.theirs.delete(id)
  }
  decide(id: string, allow: boolean) {
    const item = this.mine.get(id)
    checked(item?.requested && Date.now() < item.until, 'Request expired')
    if (allow) {
      this.link.engine.enqueue([item.file])
      this.withdraw(id)
    } else {
      this.link.send({ type: 'DENY', id })
      item.requested = false
    }
  }
  request(id: string) {
    this.link.send({ type: 'REQUEST', id })
    this.theirs.get(id)!.requested = true
  }
  handle(m: Utility) {
    if (m.type === 'TEXT') {
      this.received = m.value
      return
    }
    if (m.type === 'PUBLISH') {
      checked(this.theirs.size < 12 && !this.theirs.has(m.file.id))
      this.theirs.set(m.file.id, { meta: m.file, requested: false, until: Date.now() + 600000 })
      return
    }
    if (m.type === 'REQUEST') {
      const item = this.mine.get(m.id)
      if (item && item.until > Date.now()) item.requested = true
      else this.link.send({ type: 'DENY', id: m.id })
    }
    if (m.type === 'WITHDRAW') this.theirs.delete(m.id)
    if (m.type === 'DENY') {
      const item = this.theirs.get(m.id)
      if (item) item.requested = false
      this.notice = 'Request declined or expired.'
    }
  }
}
