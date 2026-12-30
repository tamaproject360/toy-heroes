import { chromium } from 'playwright'
import fs from 'node:fs/promises'
const base = process.env.BASE || 'http://127.0.0.1:4273/'
const browser = await chromium.launch({ channel: 'chromium', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 810 } })
await fs.mkdir('output/playwright', { recursive: true })
const shot = async (id) => {
  await page.waitForTimeout(550)
  await page.screenshot({ path: 'output/playwright/' + id + '.png' })
}
page.on('pageerror', (e) => console.error(e))
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 250))
})
try {
  await page.goto(base)
  await page.waitForSelector('.home')
  await page.evaluate(() => document.fonts.ready)
  await shot('menu')
  for (const id of ['settings', 'stages', 'help']) {
    await page.click('[data-do=' + id + ']')
    await shot(id)
    await page.keyboard.press('Escape')
  }
  await page.click('[data-do=start]')
  await page.waitForSelector('.intro', { timeout: 30000 })
  await shot('closeup')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(900)
  await shot('first')
  console.log(await page.evaluate(() => window.__toy?.stats))
  await page.keyboard.down('KeyW')
  await page.keyboard.press('Space')
  await page.waitForTimeout(470)
  await page.keyboard.up('KeyW')
  await shot('jump')
  await page.keyboard.press('Escape')
  await shot('pause')
  await page.click('[data-do=menu]')
  for (const [width, height] of [
    [844, 390],
    [390, 844],
    [1024, 768],
    [1920, 840],
  ]) {
    await page.setViewportSize({ width, height })
    await shot('menu-' + width)
  }
} finally {
  await browser.close()
}
