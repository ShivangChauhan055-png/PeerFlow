import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
import { pages, invite, button, select } from './helpers'
test('bounded VP8 WebM starts before EOF and rejects invalid media', async ({ browser }, info) => {
  const path = info.outputPath('sample.webm')
  execFileSync(ffmpeg.path, [
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=size=320x180:rate=10',
    '-t',
    '36',
    '-g',
    '10',
    '-c:v',
    'libvpx',
    '-threads',
    '2',
    '-deadline',
    'realtime',
    '-cluster_time_limit',
    '1000',
    '-an',
    path,
  ])
  const { a, b } = await pages(browser)
  await button(a, 'Create room').click()
  await invite(a, b)
  for (const p of [a, b]) await button(p, 'Stream').click()
  await select(a, 'invalid.webm', Buffer.from('bad media'))
  await expect(a.getByText(/Unsupported WebM/)).toBeVisible()
  await a.locator('input[type=file]').setInputFiles(path)
  await button(b, 'Accept stream').click()
  const video = b.locator('video')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(1)
  await video.evaluate((v: HTMLVideoElement) => v.play())
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(0.5)
  await expect(a.getByText(/Streaming ·/)).toBeVisible()
  const range = await video.evaluate((v: HTMLVideoElement) => v.buffered.end(0))
  expect(range).toBeLessThan(21)
  await button(b, 'Stop stream').click()
  await expect(a.getByText(/Peer stopped/)).toBeVisible()
  await a.context().close()
  await b.context().close()
})
