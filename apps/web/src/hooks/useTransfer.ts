import { MAX_QUEUE } from '@peerflow/protocol'
import type { Room } from './useRoom'
export function useTransfer(r: Room) {
  return (files: File[]) =>
    void r.attempt(async () => {
      if (r.active) {
        const at = r.scheduled ? Date.parse(r.scheduled) : 0
        if (r.scheduled && (!at || at <= Date.now() || at >= r.auth!.expires))
          throw Error('Choose a future time within this room’s lifetime.')
        const targets = r.all ? [...r.links.values()] : [r.active]
        if (targets.some((l) => l.engine.pending.length + files.length > MAX_QUEUE))
          throw Error('Queue is full')
        for (const l of targets) l.engine.enqueue(files, at)
        r.scheduled = ''
      } else {
        if (r.files.length + files.length > MAX_QUEUE) throw Error('Select at most 32 files')
        r.files.push(...files)
      }
    })
}
