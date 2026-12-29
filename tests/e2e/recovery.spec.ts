import { test, expect } from '@playwright/test'
import { randomBytes, createHash } from 'node:crypto'
import { button, pages, invite, select, verify } from './helpers'
test('active pause and verified recovery over a fresh WebRTC generation', async ({ browser }) => {
  test.setTimeout(120000)
  const { a, b } = await pages(browser)
  await button(a, 'Create room').click()
  await invite(a, b)
  const data = randomBytes(4 * 1024 * 1024 + 7)
  await select(a, 'resume.bin', data)
  await b.getByLabel(/Keep partial/).check()
  await button(b, 'Accept & stage').click()
  await a.evaluate(async () => {
    const path = '/src/hooks/useRoom.ts'
    const { room } = await import(path)
    const engine = room.active.engine
    await new Promise<void>((ok) => {
      function pause() {
        if (engine.current?.written > 0) {
          engine.pause(engine.current)
          ok()
        } else requestAnimationFrame(pause)
      }
      pause()
    })
  })
  await expect(b.getByText('Paused', { exact: true })).toBeVisible()
  await button(a, 'Resume').click()
  await expect(a.getByText('Transferring', { exact: true })).toBeVisible()
  await a.evaluate(async () => {
    const path = '/src/hooks/useRoom.ts'
    ;(await import(path)).room.active.pc.close()
    ;(await import(path)).room.active.stop()
  })
  await button(a, 'Retry').click()
  await expect(b.getByText(/Recovery point/)).toBeVisible()
  await button(b, 'Verify & resume').click()
  await verify(b, data)
  await b.locator('summary').filter({ hasText: 'SHA-256 verified' }).click()
  await expect(b.getByText(createHash('sha256').update(data).digest('hex'))).toBeVisible()
  await a.context().close()
  await b.context().close()
})
