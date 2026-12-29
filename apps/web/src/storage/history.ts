import type { Job } from '../transfer/job'
export type Entry = {
  id: string
  at: number
  bytes: number
  direction: string
  seconds: number
  mode: string
  retries: number
  method?: string
  state: string
}
type Table = 'history' | 'partials' | 'staged'
let db: Promise<IDBDatabase> | undefined
function connect() {
  return (db ??= new Promise((resolve, reject) => {
    const open = indexedDB.open('peerflow-v1', 1)
    open.onupgradeneeded = () => {
      for (const key of ['history', 'partials', 'staged'])
        open.result.createObjectStore(key, { keyPath: 'id' })
    }
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
  }))
}
export async function local<T>(key: Table, action: (s: IDBObjectStore) => IDBRequest<T>) {
  const store = await connect()
  return new Promise<T>((resolve, reject) => {
    const tx = store.transaction(key, 'readwrite'),
      request = action(tx.objectStore(key))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = tx.onerror = () => reject(tx.error)
  })
}
export async function history() {
  const rows: Entry[] = await local('history', (s) => s.getAll())
  const recent = rows.sort((a, b) => b.at - a.at)
  const visible = recent.filter((e) => Date.now() - e.at < 7 * 86400000).slice(0, 50)
  await Promise.all(
    recent.filter((e) => !visible.includes(e)).map((e) => local('history', (s) => s.delete(e.id))),
  )
  return visible
}
export function remember(j: Job) {
  const row: Entry = {
    id: j.id,
    at: Date.now(),
    bytes: j.written,
    direction: j.direction,
    seconds: j.elapsed,
    method: j.method,
    mode: j.mode,
    retries: j.retries,
    state: j.state,
  }
  return local('history', (s) => s.put(row))
}
