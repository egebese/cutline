import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'vite'
import { duration, maps, edit } from '../src/score.js'
const preview = process.argv.includes('--preview')
const width = preview ? 960 : 1920,
  fps = 24
const server = await createServer({ server: { port: 5188, host: '127.0.0.1', hmr: false, watch: null } })
await server.listen()
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('console', (e) => {
    if (e.type() === 'error') {
      errors.push(e.text())
      console.error(e.text().slice(0, 700))
    }
  })
  await page.goto(server.resolvedUrls.local[0] + '?render=1&width=' + width)
  await page.waitForFunction(() => window.frameAt !== undefined, null, { timeout: 60000 })
  await mkdir('deliverables', { recursive: true })
  await mkdir('test-results', { recursive: true })
  if (errors.length) throw Error('Renderer failed')
  if (preview) {
    for (const [i, t] of [
      0,
      5.26,
      6.6,
      8.79,
      10.38,
      11.87,
      14.61,
      16.72,
      ...maps
        .slice(0, 3)
        .flatMap((m, i) => [0.33, 1.79, 2.65, 3.69, 4.79, 5.45, 6.2, 7.01, 8.47].map((x) => m + x)),
      28.41,
      ...edit.map((c) => c.start + (c.end - c.start) * 0.44),
      ...edit.map((c) => c.end - 0.45),
    ].entries()) {
      const data = await page.evaluate((t) => window.frameAt(t), t)
      await writeFile('test-results/frame' + i + '.jpg', Buffer.from(data, 'base64'))
    }
  } else {
    const pcm = Buffer.alloc(48000 * duration * 4)
    for (const [start, data] of await page.evaluate(() => window.getFoley()))
      Buffer.from(data, 'base64').copy(pcm, Math.round(start * 48000) * 4)
    await writeFile('test-results/foley.pcm', pcm)
    const proc = spawn(
      'ffmpeg',
      [
        '-v',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-vcodec',
        'mjpeg',
        '-i',
        'pipe:0',
        '-i',
        'public/music/lose-ourselves-tonight.m4a',
        '-f',
        's16le',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-i',
        'test-results/foley.pcm',
        '-filter_complex',
        '[1:a][2:a]amix=inputs=2:weights=0.83 1:normalize=0,alimiter=limit=0.97:level=false:latency=true[a]',
        '-map',
        '0:v',
        '-map',
        '[a]',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-preset',
        'fast',
        '-crf',
        '16',
        '-c:a',
        'aac',
        '-b:a',
        '256k',
        '-movflags',
        '+faststart',
        '-t',
        String(duration),
        'deliverables/Sunset-Run-Lyrics.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const done = once(proc, 'close')
    for (let i = 0; i < duration * fps; i++) {
      const data = await page.evaluate((t) => window.frameAt(t), i / fps)
      if (errors.length) throw Error('Frame failed')
      if (!proc.stdin.write(Buffer.from(data, 'base64'))) await once(proc.stdin, 'drain')
      if (i % (fps * 3) === 0) console.log(i / fps, 's')
    }
    proc.stdin.end()
    if ((await done)[0]) throw Error('Video encode failed')
  }
} finally {
  await browser.close()
  await server.close()
}
