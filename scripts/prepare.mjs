// Refresh the portable fallback, chapter stills and transport waveform after rendering.
import { execFileSync as run } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import sharp from 'sharp'
const master = 'deliverables/Sunset-Run-Lyrics.mp4'
const ff = (...args) => run('ffmpeg', ['-loglevel', 'error', '-y', ...args], { maxBuffer: 15e6 })
mkdirSync('public/stills', { recursive: true })
for (const [name, t] of [
  ['cover', 0],
  [0, 0],
  [4, 7.6],
  [10, 19.6],
  [14, 53.75],
]) {
  const bytes = ff(
    '-ss',
    String(t),
    '-i',
    master,
    '-frames:v',
    '1',
    '-f',
    'image2pipe',
    '-vcodec',
    'png',
    '-',
  )
  await sharp(bytes)
    .resize(name === 'cover' ? 1440 : 320)
    .webp({ quality: 88 })
    .toFile('public/stills/' + name + '.webp')
}
const pcm = ff(
  '-i',
  'public/music/lose-ourselves-tonight.m4a',
  '-ar',
  '12000',
  '-ac',
  '1',
  '-f',
  'f32le',
  '-',
)
const samples = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 4)
const wave = Array.from({ length: 240 }, (_, i) => {
  const seg = samples.subarray((i * samples.length) / 240, ((i + 1) * samples.length) / 240)
  return Math.sqrt(seg.reduce((v, x) => v + x * x, 0) / seg.length)
})
const peak = Math.max(...wave)
writeFileSync('src/wave.json', JSON.stringify(wave.map((n) => Math.round((100 * n) / peak))) + '\n')
if (!process.argv.includes('--stills'))
  ff(
    '-i',
    master,
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '21',
    '-maxrate',
    '5600k',
    '-bufsize',
    '9000k',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    '-c:a',
    'copy',
    'public/sunset-run.mp4',
  )
