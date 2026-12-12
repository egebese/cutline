import sharp from 'sharp'
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => {
  console.log(e)
  errors.push(e)
})
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') {
    console.log(m.text().slice(0, 1300))
    if (m.type() === 'error') errors.push(m.text())
  }
})
const dir = 'test-results/weather/'
await mkdir(dir, { recursive: true })
try {
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#play:enabled')
  await page.evaluate(async () => {
    const { createEngine } = await import('/src/engine.js')
    const { initialProject } = await import('/src/story.js')
    const el = document.createElement('canvas')
    const engine = await createEngine(el)
    window.draw = (n, time, extra = {}) => {
      const s = initialProject().shots[n]
      engine.render(Object.assign(s, extra), time)
      return el.toDataURL('image/jpeg', 0.96).split(',')[1]
    }
  })
  for (const [n, t] of [0, 2, 2, 3, 2, 2, 3, 2, 2, 4].entries()) {
    const data = await page.evaluate(([n, t]) => window.draw(n, t), [n, t])
    await writeFile(dir + n + '.jpg', Buffer.from(data, 'base64'))
  }
  for (const [place, weather] of [
    [0, 4],
    [1, 4],
    [2, 4],
    [2, 2],
    [1, 5],
    [2, 1],
  ]) {
    const data = await page.evaluate(
      ([place, weather]) => window.draw(7, 1.25, { place, weather, amount: 86 }),
      [place, weather],
    )
    await writeFile(dir + 'set' + place + '-' + weather + '.jpg', Buffer.from(data, 'base64'))
  }
  for (const [n, t] of [
    [4, 0.875],
    [4, 3.55],
    [2, 0.12],
    [2, 1.18],
    [9, 0.875],
    [9, 1.65],
    [9, 2.7],
    [9, 4.1],
  ]) {
    const data = await page.evaluate(([n, t]) => window.draw(n, t), [n, t])
    await writeFile(dir + 'fx' + n + '-' + t + '.jpg', Buffer.from(data, 'base64'))
  }
  // Compare the same frame to an all-in-focus reference to separate
  // texture detail from defocus. Sample Nico, the car, the motel and skyline.
  const regions = [
    [220, 230, 57, 56],
    [700, 435, 145, 80],
    [1090, 276, 114, 130],
    [603, 261, 140, 107],
  ]
  async function sharpness(aperture, focus = 0) {
    const base64 = await page.evaluate((extra) => window.draw(0, 1.4, extra), {
      grain: 0,
      tilt: 0, // Match the opener framing used by the four fixed pixel regions.
      aperture,
      focus,
    })
    const frame = Buffer.from(base64, 'base64')
    await writeFile(dir + 'lens-' + aperture + '-' + focus + '.jpg', frame)
    const { data, info } = await sharp(frame).greyscale().raw().toBuffer({ resolveWithObject: true })
    return regions.map(([x, y, w, h]) => {
      let energy = 0
      for (let row = y; row < y + h; row++)
        for (let col = x; col < x + w; col++) {
          const i = row * info.width + col
          energy += (data[i] - data[i + 2]) ** 2 + (data[i] - data[i + 2 * info.width]) ** 2
        }
      return Math.sqrt(energy / (w * h))
    })
  }
  const reference = await sharpness(0)
  const normalized = (values) => values.map((v, i) => v / reference[i])
  const detail = normalized(await sharpness(44))
  const strong = normalized(await sharpness(100))
  const distant = normalized(await sharpness(44, 38))
  console.log(
    'Relative detail at four depths:',
    detail.map((n) => n.toFixed(2)),
  )
  assert.ok(detail[0] > 0.9 && detail[1] > 0.7, 'Lost foreground or car detail')
  assert.ok(detail[1] > detail[2] && detail[2] > detail[3] + 0.06, 'Distance falloff flattened')
  assert.ok(
    strong[0] > 0.9 && strong[2] < detail[2] && strong[3] < detail[3],
    'Aperture did not change the background',
  )
  assert.ok(distant[0] < 0.5 && distant[3] > 0.65, 'Manual focus did not switch to the skyline')

  // Track the lit edge of the central pump column at maximum camera travel.
  // A warped depth mesh previously shifted it by >30px over these 90 rows.
  const column = await page.evaluate(() =>
    window.draw(1, 6, {
      cast: [{ show: false }, { show: false }, { show: false, drive: 0 }],
      pose: 0,
      place: 2,
      seconds: 6,
      move: 4,
      depth: 100,
      speed: 100,
      focus: 45,
      zoom: 110,
      grain: 0,
      air: 0,
      aperture: 0,
      weather: 0,
      tilt: 0,
      pan: 0,
    }),
  )
  const jpeg = Buffer.from(column, 'base64')
  await writeFile(dir + 'column.jpg', jpeg)
  const { data, info } = await sharp(jpeg).greyscale().raw().toBuffer({ resolveWithObject: true })
  const edge = []
  for (let y = 170; y <= 260; y += 10) {
    let gradient = 0,
      peak = 0
    for (let x = 700; x < 836; x++) {
      const i = y * info.width + x
      const step = data[i - 2] - data[i + 2]
      if (step > gradient) {
        gradient = step
        peak = x
      }
    }
    assert.ok(gradient > 40, 'Column edge missing')
    edge.push(peak)
  }
  const drift = Math.max(...edge) - Math.min(...edge)
  console.log('Column edge variation:', drift, 'px')
  assert.ok(drift <= 3, 'Column bends during camera motion')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
