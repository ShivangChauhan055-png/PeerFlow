import { TaskWorker } from '../workers/rpc'
export class Hash {
  private task = new TaskWorker(
    new Worker(new URL('../workers/hash.worker.ts', import.meta.url), { type: 'module' }),
  )
  prefix(source: Blob) {
    return this.task.run<string>('prefix', source)
  }
  add(bytes: Uint8Array<ArrayBuffer>) {
    return this.task.run<Uint8Array<ArrayBuffer>>('chunk', bytes, [bytes.buffer])
  }
  finish() {
    return this.task.run<string>('finish')
  }
  stop() {
    this.task.stop()
  }
}
