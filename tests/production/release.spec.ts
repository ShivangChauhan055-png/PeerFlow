import { test, expect } from '@playwright/test'
import { pages, button, invite, select, verify } from '../e2e/helpers'
test('release SPA, CSP, health, QR and worker-backed download', async ({ browser, request }) => {
  const { a, b } = await pages(browser)
  const health = await request.get('http://localhost:3001/healthz')
  expect(await health.json()).toEqual({ version: 1, ok: true })
  for (const path of ['/join', '/settings', '/help']) {
    await a.goto(path)
    await a.reload()
    await expect(a.getByRole('heading', { level: 1 })).toBeVisible()
  }
  const policy = await a
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute('content')
  expect(policy).toContain("connect-src 'self' http://localhost:3001 ws://localhost:3001")
  await a.goto('/')
  await button(a, 'Create room').click()
  await invite(a, b, 'QR')
  const data = Buffer.alloc(1048576, 7)
  await select(a, 'release.bin', data)
  await button(b, 'Accept & stage').click()
  await verify(b, data)
  await a.context().close()
  await b.context().close()
})
