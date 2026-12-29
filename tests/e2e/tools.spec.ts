import { test, expect } from '@playwright/test'
import { pages, invite, button, select, verify } from './helpers'
test('explicit plain text, approved basket and local history', async ({ browser }) => {
  const { a, b } = await pages(browser)
  await button(a, 'Create room').click()
  await invite(a, b)
  const text = '<b>Plain text only.</b>'
  for (const p of [a, b]) await button(p, 'Clipboard').click()
  await a.locator('textarea').fill(text)
  await button(a, 'Send text').click()
  await expect(b.locator('pre')).toHaveText(text)
  await b.context().grantPermissions(['clipboard-write', 'clipboard-read'])
  await button(b, 'Copy text').click()
  await expect(b.getByText('Copied', { exact: true })).toBeVisible()
  await b.locator('textarea').fill('Reply')
  await button(b, 'Send text').click()
  await expect(a.locator('pre')).toHaveText('Reply')
  for (const p of [a, b]) await button(p, 'Basket').click()
  const bytes = Buffer.from('basket')
  await select(b, 'sample.txt', bytes)
  await button(a, 'Request').click()
  await button(b, 'Approve request').click()
  await button(a, 'Accept in memory').click()
  await button(a, 'Transfer').click()
  await verify(a, bytes)
  await button(a, 'Analytics').click()
  await expect(a.getByText('Receive · 6 B')).toBeVisible()
  await a.reload()
  await a.getByRole('link', { name: 'Settings' }).click()
  await button(a, 'Clear history').click()
  await expect
    .poll(() =>
      a.evaluate(async () => {
        const path = '/src/storage/history.ts'
        return (await (await import(path)).history()).length
      }),
    )
    .toBe(0)
  await a.context().close()
  await b.context().close()
})
test('three-device mesh with independent accept, decline and leave', async ({ browser }) => {
  const { a, b } = await pages(browser),
    c = await browser.newPage()
  await a.getByLabel(/Group room/).check()
  await button(a, 'Create room').click()
  await invite(a, b)
  await invite(a, c, 'Link', 'Tablet')
  await expect(c.getByText(/Connected ·/)).toHaveCount(2)
  await a.getByLabel('Send to').selectOption('all')
  const data = Buffer.from('hello')
  await select(a, 'group.txt', data)
  await button(c, 'Decline').click()
  await button(b, 'Accept in memory').click()
  await verify(b, data)
  await expect(a.getByText('Declined', { exact: true })).toBeVisible()
  await button(c, 'Leave room').click()
  await expect(a.getByText(/Connected ·/)).toHaveCount(1)
  await Promise.all([a, b, c].map((p) => p.context().close()))
})
