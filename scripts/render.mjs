import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'vite'
import { duration } from '../src/score.js'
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
  page.on('pageerror', (e) => console.error(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') console.error(e.text().slice(0, 700))
  })
  await page.goto(server.resolvedUrls.local[0] + '?render=1&width=' + width)
  await page.waitForFunction(() => window.frameAt !== undefined, null, { timeout: 60000 })
  await mkdir('deliverables', { recursive: true })
  await mkdir('test-results', { recursive: true })
  if (preview) {
    for (const [i, t] of [
      0, 1.9, 3.6, 4, 5, 6.1, 7.8, 9.7, 11.2, 12.95, 14.38, 16.3, 17.95, 18.95, 20.62, 23.19, 23.9, 30.6,
      37.55, 52.9,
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
        'public/music/low-beams.mp3',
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
        'deliverables/Sunset-Run.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const done = once(proc, 'close')
    for (let i = 0; i < duration * fps; i++) {
      const data = await page.evaluate((t) => window.frameAt(t), i / fps)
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
