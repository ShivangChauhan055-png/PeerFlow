import { test, expect } from '@playwright/test'
import { pages, invite, button, select, verify } from './helpers'
test('active scheduling, explicit acceptance and private download recovery after refresh', async ({
  browser,
}) => {
  const { a, b } = await pages(browser)
  await button(a, 'Create room').click()
  await invite(a, b)
  await a.getByText('Schedule transfer').click()
  const when = new Date(Date.now() + 4000)
  await a
    .getByLabel('Local start time')
    .fill(new Date(when.getTime() - when.getTimezoneOffset() * 60000).toISOString().slice(0, 19))
  const data = Buffer.from('scheduled')
  await select(a, 'future.bin', data)
  await expect(a.getByText('Scheduled', { exact: true })).toBeVisible()
  await expect(button(b, 'Accept & stage')).toHaveCount(0)
  await button(b, 'Accept & stage').click()
  await expect(button(b, 'Download')).toBeVisible()
  await b.reload()
  await b.getByRole('link', { name: 'Settings' }).click()
  await verify(b, data)
  await a.context().close()
  await b.context().close()
})
test('storage refusal before sending, malformed data closes peer, retry succeeds', async ({
  browser,
}) => {
  const { a, b } = await pages(browser)
  await button(a, 'Create room').click()
  await invite(a, b)
  await select(a, 'unavailable.bin', Buffer.from('x'))
  await button(b, 'Accept & stage').waitFor()
  await b.evaluate(() => {
    Object.defineProperty(navigator.storage, 'estimate', {
      value: async () => ({ quota: 1, usage: 1 }),
    })
  })
  await button(b, 'Accept & stage').click()
  await expect(b.getByText(/Insufficient private/)).toBeVisible()
  await expect(a.getByText('Offered', { exact: true })).toBeVisible()
  await button(b, 'Decline').click()
  await a.evaluate(async () => {
    const path = '/src/hooks/useRoom.ts'
    ;(await import(path)).room.active.binary.send(new ArrayBuffer(3))
  })
  await expect(b.getByText(/Invalid peer data/)).toBeVisible()
  await button(b, 'Retry').click()
  await expect(a.getByText(/Connected ·/)).toBeVisible()
  await a.context().close()
  await b.context().close()
})
test('mobile home and room fit 320px and retain theme', async ({ browser }, info) => {
  const { a, b } = await pages(browser)
  await a.screenshot({ path: info.outputPath('home.png'), fullPage: true })
  await b.setViewportSize({ width: 320, height: 740 })
  await b.goto('/')
  await button(b, 'Toggle theme').click()
  await b.reload()
  await expect(b.locator('.shell')).toHaveClass(/dark/)
  expect(await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await button(a, 'Create room').click()
  await invite(a, b, 'Link')
  await b.screenshot({ path: info.outputPath('phone.png'), fullPage: true })
  expect(await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await a.context().close()
  await b.context().close()
})
test('cancelled picker keeps offer pending, writable commit preserves bytes', async ({
  browser,
}) => {
  const { a, b } = await pages(browser)
  // Substitute only the OS chooser. The FileSystemWritableFileStream and WebRTC data are real.
  await b.addInitScript(() => {
    let first = true
    Object.defineProperty(window, 'showSaveFilePicker', {
      value: async () => {
        if (first) {
          first = false
          throw new DOMException('Picker cancelled', 'AbortError')
        }
        return (await navigator.storage.getDirectory()).getFileHandle('direct-test', {
          create: true,
        })
      },
    })
  })
  await button(a, 'Create room').click()
  await invite(a, b)
  await select(a, 'direct.txt', Buffer.from('verified commit'))
  await button(b, 'Accept & save').click()
  await expect(b.getByText('Picker cancelled')).toBeVisible()
  await expect(a.getByText('Offered', { exact: true })).toBeVisible()
  await button(b, 'Accept & save').click()
  await expect(b.getByText('Saved', { exact: true })).toBeVisible()
  expect(
    await b.evaluate(async () => {
      const h = await (await navigator.storage.getDirectory()).getFileHandle('direct-test')
      return (await h.getFile()).text()
    }),
  ).toBe('verified commit')
  await a.context().close()
  await b.context().close()
})
test('checksum mismatch aborts the stage and does not offer a download', async ({ browser }) => {
  const { a, b } = await pages(browser)
  await button(a, 'Create room').click()
  await invite(a, b)
  // Alter only the digest. Frame transport, receiver hashing and disk I/O stay real.
  await a.evaluate(async () => {
    const path = '/src/hooks/useRoom.ts'
    const link = (await import(path)).room.active
    const send = link.send.bind(link)
    link.send = (m: { type: string }) =>
      send(m.type === 'FINISH' ? { ...m, hash: '0'.repeat(64) } : m)
  })
  await select(a, 'mismatch.txt', Buffer.from('bounded integrity check'))
  await button(b, 'Accept & stage').click()
  await expect(b.getByText('SHA-256 mismatch')).toBeVisible()
  await expect(a.getByText(/Peer reported integrity/)).toBeVisible()
  await expect(button(b, 'Download')).toHaveCount(0)
  await expect
    .poll(() =>
      b.evaluate(async () => {
        const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('peerflow-v1')
        let count = 0
        for await (const key of (
          dir as FileSystemDirectoryHandle & { keys(): AsyncIterable<string> }
        ).keys())
          if (key) count++
        return count
      }),
    )
    .toBe(0)
  await a.context().close()
  await b.context().close()
})
