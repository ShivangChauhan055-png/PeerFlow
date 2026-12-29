import { expect, type Page, type Browser } from '@playwright/test'
import jsQR from 'jsqr'
import { readFile } from 'node:fs/promises'
export const button = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).first()
export async function pages(browser: Browser) {
  const a = await browser.newPage(),
    b = await browser.newPage({ viewport: { width: 390, height: 844 } })

  for (const p of [a, b]) p.on('pageerror', (e) => console.error(e.message))
  await a.goto('/')
  return { a, b }
}
export async function invite(a: Page, b: Page, mode = 'Code', name = 'Phone') {
  await button(a, mode).click()
  if (mode === 'Code') {
    const code = await a.locator('.code').innerText()
    await b.goto('/join')
    await b.getByLabel('Pairing code').fill(code)
  } else {
    let url: string
    if (mode === 'Link') url = await a.getByLabel('Invitation link').inputValue()
    else {
      const pixels = await a.locator('img.qr').evaluate(async (img: HTMLImageElement) => {
        await img.decode()
        const c = document.createElement('canvas')
        c.width = c.height = 432
        const ctx = c.getContext('2d')!
        ctx.drawImage(img, 0, 0)
        return Array.from(ctx.getImageData(0, 0, 432, 432).data)
      })
      url = jsQR(new Uint8ClampedArray(pixels), 432, 432)!.data
    }
    await b.goto(url)
    await expect(b.getByText('Invitation received')).toBeVisible()
    expect(b.url()).toMatch(/\/join$/)
  }
  await b.getByLabel('Device name').fill(name)
  await button(b, 'Request to join').click()
  await button(a, 'Approve').click()
  await expect(b.getByText(/Connected ·/).first()).toBeVisible()
  await expect(a.getByText(/Connected ·/).first()).toBeVisible()
}
export const select = (p: Page, name: string, buffer: Buffer) =>
  p
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name, mimeType: 'application/octet-stream', buffer })
export async function verify(p: Page, bytes: Buffer) {
  await button(p, 'Download').waitFor({ timeout: 60000 })
  const event = p.waitForEvent('download')
  await button(p, 'Download').click()
  const download = await event
  expect((await readFile(await download.path())).equals(bytes)).toBe(true)
  await button(p, 'Discard').click()
}
