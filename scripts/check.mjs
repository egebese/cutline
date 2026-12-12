import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const url = process.env.URL || 'http://127.0.0.1:5173/'
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await mkdir('test-results', { recursive: true })
const errors = []
page.on('pageerror', (e) => {
  console.error(e.message)
  errors.push(e.message)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    console.log(m.text().slice(0, 200))
    errors.push(m.text())
  }
})
const snap = async (name) =>
  page.screenshot({ path: 'test-results/' + name + '.jpg', quality: 90, fullPage: true })
try {
  await page.goto(url)
  await page.waitForSelector('#play:enabled', { state: 'visible', timeout: 90000 })
  await snap('home')
  assert(await page.isVisible('#film'))
  const frame = () =>
    page.evaluate(() => document.querySelector('#film').toDataURL('image/jpeg', 0.85).slice(-14000))
  const first = await frame()
  await page.waitForTimeout(350)
  assert.notEqual(await frame(), first, 'The parked car must emit moving exhaust')
  await page.click('#play')
  await page.waitForFunction(() => Number(document.querySelector('#scrub').value) > 0.25)
  await page.click('#volume')
  await page.click('#play')
  await page.click('[data-chapter="1"]')
  assert.equal(await page.getAttribute('#scrub', 'max'), '119.76')
  const seek = async (t) =>
    page.evaluate((t) => {
      const el = document.querySelector('#scrub')
      el.value = String(t)
      el.dispatchEvent(new Event('input'))
    }, t)
  const pixels = () => page.evaluate(() => document.querySelector('#film').toDataURL('image/jpeg', 0.9))
  for (const t of [6.51, 10, 14.55, 20.38]) {
    await seek(t)
    const withLyrics = await pixels()
    await page.click('#lyrics')
    assert.equal(await page.getAttribute('#lyrics', 'aria-pressed'), 'false')
    const same = withLyrics === (await pixels())
    assert.equal(same, t < 18.25, 'Unexpected lyric visibility at ' + t)
    await page.click('#lyrics')
  }
  await page.click('[data-chapter="2"]')
  await page.waitForSelector('#maps:visible')
  for (const [i, t] of [18.25, 29.46, 38.43].entries()) {
    await page.click('[data-map="' + i + '"]')
    assert(Math.abs(Number(await page.inputValue('#scrub')) - t) < 0.05)
    await seek(t + (i ? 5.9 : 8.1))
    await snap('reconstruction-' + i)
  }
  await seek(55.84)
  await snap('car-type')
  await seek(52.68)
  await snap('portrait-type')
  await page.click('[data-chapter="3"]')
  await page.click('#tune')
  await page.click('[data-weather="1"]')
  await snap('controls')
  assert.equal(await page.locator('#shot option').count(), 18)
  await page.click('[data-tab="1"]')
  await page.check('#depth')
  await page.click('#film')
  assert(Number(await page.inputValue('[data-field=focus]')) > 0)
  await page.selectOption('#shot', '4')
  await page.click('[data-tab="3"]')
  await page.check('[data-show="0"]')
  await page.fill('[data-field="headlights"]', '15')
  await page.fill('[data-field="lamps"]', '20')
  await page.fill('[data-field="exhaust"]', '10')
  await page.click('#reset')
  assert.equal(await page.inputValue('[data-field="headlights"]'), '80')
  await page.click('#close')
  await page.click('#prev')
  await page.click('#next')
  await page.click('[data-chapter="0"]')
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('mobile')
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.click('#tune')
  await page.click('[data-tab="0"]')
  await page.click('[data-weather="3"]')
  await snap('mobile-controls')
  await page.click('#close')
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (t, ...a) {
      return t === 'webgl2' ? null : original.call(this, t, ...a)
    }
  })
  await page.reload()
  await page.waitForSelector('video')
  await page.click('#play')
  await page.waitForFunction(() => document.querySelector('video').currentTime > 0.1)
  assert(await page.evaluate(() => document.querySelector('video').duration > 119))
  assert(!(await page.isVisible('#lyrics')))
  assert.equal(errors.filter((e) => !e.includes('Error creating WebGL context')).length, 0)
  console.log('Passed', url)
} finally {
  await browser.close()
}
