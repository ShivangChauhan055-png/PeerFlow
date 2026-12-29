import { test, expect, chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { open, unlink } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { createHash } from 'node:crypto'
import { invite, button } from './helpers'
async function hash(path: string) {
  const h = createHash('sha256')
  for await (const bytes of createReadStream(path)) h.update(bytes)
  return h.digest('hex')
}
test('local disk benchmark', async ({ browser }, info) => {
  test.skip(!process.env.BENCH_MIB, 'Opt in with BENCH_MIB')
  test.setTimeout(1800000)
  const mib = Number(process.env.BENCH_MIB)
  if (!Number.isInteger(mib) || mib < 1 || mib > 5120) throw Error('Choose 1–5120 MiB')
  const path = info.outputPath('synthetic.bin')
  const f = await open(path, 'w')
  await f.truncate(mib * 1048576)
  await f.write(Buffer.from('PeerFlow'), 0, 8, mib * 1048576 - 8)
  await f.close()
  const digest = await hash(path)
  const a = await browser.newPage()
  const disk = await chromium.launchPersistentContext('', {
    channel: process.env.CHROME_CHANNEL || (process.platform === 'darwin' ? 'chrome' : undefined),
    baseURL: 'http://localhost:5173',
    acceptDownloads: true,
  })
  try {
    const b = await disk.newPage()
    await a.goto('/')
    await button(a, 'Create room').click()
    await invite(a, b)
    await a.locator('input[type=file]').first().setInputFiles(path)
    await button(b, 'Accept & stage').waitFor()
    const cdp = await browser.newBrowserCDPSession()
    const diskCdp = await disk.browser()!.newBrowserCDPSession()
    const sessions = await Promise.all([a, b].map((p) => p.context().newCDPSession(p)))
    async function sample() {
      const { processInfo } = await cdp.send('SystemInfo.getProcessInfo')
      const ids = processInfo
        .concat((await diskCdp.send('SystemInfo.getProcessInfo')).processInfo)
        .filter((p) => p.type === 'renderer')
        .map((p) => p.id)
      const rss = ids.length
        ? execFileSync('ps', ['-o', 'rss=', '-p', ids.join(',')], { encoding: 'utf8' })
            .trim()
            .split(/\s+/)
            .reduce((n, v) => n + Number(v), 0)
        : 0
      const heaps = await Promise.all(sessions.map((s) => s.send('Runtime.getHeapUsage')))
      return [
        rss / 1024,
        ...heaps.map((h) => h.usedSize / 1048576),
        ...heaps.map((h) => h.backingStorageSize / 1048576),
      ]
    }
    const baseline = await sample()
    const quota = await b.evaluate(async () => {
      const { usage, quota } = await navigator.storage.estimate()
      return { usage, quota }
    })
    let peak = baseline.slice(),
      count = 0
    const start = performance.now()
    await button(b, 'Accept & stage').click()
    while (!(await button(b, 'Download').isVisible())) {
      await b.waitForTimeout(1000)
      const stats = await sample()
      peak = peak.map((n, i) => Math.max(n, stats[i]))
      if (++count % 20 === 0)
        console.log(
          'sample',
          count,
          (await b.locator('progress').count())
            ? await b.locator('progress').evaluate((el: HTMLProgressElement) => el.value)
            : 0,
          peak,
        )
      if (await b.getByText('Failed', { exact: true }).count())
        throw Error(await b.locator('article [role=alert]').innerText())
    }
    const seconds = (performance.now() - start) / 1000
    const event = b.waitForEvent('download', { timeout: 180000 })
    await button(b, 'Download').click()
    const file = await event
    expect(await hash(await file.path())).toBe(digest)
    console.log(
      JSON.stringify({
        version: browser.version(),
        quota,
        mode: await b.locator('.peer .tag').first().innerText(),
        seconds,
        mib,
        mibps: mib / seconds,
        baseline,
        peak,
        count,
        hash: digest,
      }),
    )
    await button(b, 'Discard').click()
  } finally {
    await a.context().close()
    await disk.close()
    await unlink(path)
  }
})
