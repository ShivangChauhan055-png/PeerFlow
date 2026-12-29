import { test, expect } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { button, pages, invite, select, verify } from './helpers'
test('real QR, staged byte equality, reverse direction and empty file', async ({ browser }) => {
  test.setTimeout(90000)
  const { a, b } = await pages(browser)
  const data = randomBytes(5 * 1024 ** 2 + 31)
  await select(a, 'movie-✅.bin', data)
  await button(a, 'Create room').click()
  await invite(a, b, 'QR')
  await button(b, 'Accept & stage').click()
  await verify(b, data)
  await expect(a.getByText('Complete', { exact: true })).toBeVisible()
  await select(b, 'back.bin', data.subarray(0, 1025))
  await button(a, 'Accept in memory').click()
  await verify(a, data.subarray(0, 1025))
  await select(a, 'empty.bin', Buffer.alloc(0))
  await button(b, 'Accept & stage').click()
  await verify(b, Buffer.alloc(0))
  for (const p of [a, b]) {
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await p.context().close()
  }
})
for (const mode of ['Code', 'Link'])
  test(
    mode + ' admits and sequential queue supports rejection and cancellation',
    async ({ browser }) => {
      const { a, b } = await pages(browser)
      await button(a, 'Create room').click()
      await invite(a, b, mode)
      await a.locator('input[type=file]').setInputFiles(
        ['one', 'two'].map((name) => ({
          name,
          mimeType: 'text/plain',
          buffer: Buffer.from(name),
        })),
      )
      await button(b, 'Decline').click()
      await expect(b.getByText('two', { exact: true })).toBeVisible()
      await button(a, 'Cancel two').click()
      await expect(b.getByText('Cancelled', { exact: true })).toBeVisible()
      await a.context().close()
      await b.context().close()
    },
  )
