export class TaskWorker {
  private current?: { resolve: (result: unknown) => void; reject: (e: Error) => void }
  private ended = false
  constructor(private worker: Worker) {
    worker.onmessage = (e) => {
      const c = this.current
      this.current = undefined
      if (e.data.error) c?.reject(Error(e.data.error))
      else c?.resolve(e.data.result)
    }
    worker.onerror = () => this.stop()
  }
  async run<T = void>(op: string, data?: unknown, transfer: Transferable[] = []): Promise<T> {
    if (this.ended || this.current) throw Error('Worker unavailable')
    return new Promise((resolve, reject) => {
      this.current = { resolve: (r) => resolve(r as T), reject }
      try {
        this.worker.postMessage({ op, data }, transfer)
      } catch (e) {
        this.current = undefined
        reject(e)
      }
    })
  }
  stop() {
    this.ended = true
    this.worker.terminate()
    this.current?.reject(Error('Worker stopped'))
    this.current = undefined
  }
}
