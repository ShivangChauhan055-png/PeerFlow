/* global process, window, RTCPeerConnection, pc, navigator, Worker, URL, Blob, file, document, console */
import { createServer } from 'node:http'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const server = createServer((_, res) => {
  res.setHeader('Content-Type', 'text/html')
  res.end('<title>Local storage probe</title>')
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined })
try {
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()])
  for (const p of [a, b]) {
    await p.goto('http://127.0.0.1:' + server.address().port)
    await p.evaluate(() => {
      window.pc = new RTCPeerConnection()
      window.signal = async (remote) => {
        if (remote) await pc.setRemoteDescription(remote)
        await pc.setLocalDescription()
        if (pc.iceGatheringState !== 'complete')
          await new Promise(
            (ok) =>
              (pc.onicegatheringstatechange = () => {
                if (pc.iceGatheringState === 'complete') ok()
              }),
          )
        return pc.localDescription.toJSON()
      }
    })
  }
  const offer = await a.evaluate(() => {
    const c = pc.createDataChannel('probe')
    c.onopen = () => c.send('peerflow')
    return window.signal()
  })
  const answer = await b.evaluate((s) => {
    window.received = new Promise(
      (ok) => (pc.ondatachannel = (e) => (e.channel.onmessage = (m) => ok(m.data))),
    )
    return window.signal(s)
  }, offer)
  await a.evaluate((s) => pc.setRemoteDescription(s), answer)
  assert.equal(await b.evaluate(() => window.received), 'peerflow')
  const info = await b.evaluate(async () => {
    const dir = await navigator.storage.getDirectory(),
      h = await dir.getFileHandle('probe', { create: true })
    const worker = new Worker(
      URL.createObjectURL(
        new Blob(
          [
            'onmessage=async e=>{const f=await e.data.createSyncAccessHandle(); f.write(new TextEncoder().encode("test")); f.flush(); f.close();postMessage(true)}',
          ],
          { type: 'text/javascript' },
        ),
      ),
    )
    await new Promise((ok, fail) => {
      worker.onerror = fail
      worker.onmessage = ok
      worker.postMessage(h)
    })
    worker.terminate()
    window.file = await h.getFile()
    return {
      picker: typeof window.showSaveFilePicker,
      opfsSize: file.size,
      quota: await navigator.storage.estimate(),
    }
  })
  const download = b.waitForEvent('download')
  await b.evaluate(() => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = 'probe.txt'
    link.click()
  })
  assert.equal(await readFile(await (await download).path(), 'utf8'), 'test')
  console.log('WebRTC, OPFS worker and small export verified', browser.version(), info)
} finally {
  await browser.close()
  server.close()
}
