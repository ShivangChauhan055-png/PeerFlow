import { SegmentReader } from '../media/segmentReader'
let reader: SegmentReader
self.onmessage = async ({ data: { op, data } }: MessageEvent) => {
  try {
    if (op === 'init') reader = new SegmentReader(data)
    const result = op === 'init' ? await reader.init() : await reader.next()
    self.postMessage({ result }, { transfer: result ? [result] : [] })
  } catch {
    self.postMessage({ error: 'Unsupported WebM. Use Transfer to send the original file.' })
  }
}
