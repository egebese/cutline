// Convert the Nano Banana 3 passes and Tripo GLBs downloaded by the build pipeline.
import sharp from 'sharp'
import { copyFile, mkdir, access } from 'node:fs/promises'
import { join } from 'node:path'
import { plan } from './generation.mjs'
const dir = process.argv[2] || 'raw'
const source = (name) => join(dir, name)
const target = process.argv[3] ?? 'all'
if (target !== 'all' && !/^(map|actor):[012]$/.test(target))
  throw Error('Pack a complete map:N, actor:N or all.')
// Check the whole selection before touching the player.
for (const task of plan(target)) for (const file of task.files) await access(source(file))
const out = 'public/media/'
await mkdir(out, { recursive: true })
for (let i = 0; i < 3; i++) {
  const dest = (name) => out + i + '-' + name + '.webp'
  if (target === 'all' || target === 'actor:' + i) {
    await copyFile(source('models' + i + '-0.glb'), out + i + '.glb')
    await sharp(source('cast' + i + '-0.png'))
      .resize(960)
      .webp()
      .toFile(dest('cast'))
  }
  if (target !== 'all' && target !== 'map:' + i) continue
  await sharp(source('plates' + i + '-0.jpg'))
    .resize(1920)
    .webp({ quality: 94 })
    .toFile(dest('photo'))
  await sharp(source('plates' + i + '-0.jpg'))
    .resize(300)
    .webp()
    .toFile(dest('thumb'))
  await sharp(source('mat' + i + '-0.png'))
    .webp({ lossless: true })
    .toFile(dest('mask'))
  await sharp(source('depth' + (2 * i + 1) + '-0.png'))
    .webp({ quality: 93 })
    .toFile(dest('normal'))
  // NB3 returns spectral depth, red/black near through blue, magenta and white at infinity.
  const { data, info } = await sharp(source('depth' + 2 * i + '-0.png'))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const dst = Buffer.alloc(width * height)
  for (let j = 0; j < dst.length; j++) {
    const r = data[j * 3],
      g = data[j * 3 + 1],
      b = data[j * 3 + 2]
    const M = Math.max(r, g, b),
      m = Math.min(r, g, b),
      d = M - m || 1
    let h = M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d
    if (h < -0.5) h += 6
    // Achromatic white is the far endpoint, not desaturated red.
    if (m > 180 && d < 60) h = 5
    dst[j] = Math.round(Math.min(255, Math.max(0, ((M / 255 + Math.min(5, h) + m / 255) / 7) * 255)))
  }
  await sharp(dst, { raw: { width, height, channels: 1 } })
    .blur(1.4)
    .webp({ lossless: true })
    .toFile(dest('depth'))
  for (let n = 0; n < 3; n++)
    await sharp(source('layers' + i + '-' + n + '.png'))
      .webp({ quality: 91, alphaQuality: 97 })
      .toFile(dest('layer' + n))
}

// Optional sources. The packaged portraits and pavement remain usable without raw artwork.
for (const [file, dest] of [
  ['asphalt.png', 'aggregate'],
  ['detail0-0.png', '0-portrait'],
  ['detail1-0.png', '1-portrait'],
]) {
  if (target !== 'all' && target !== 'actor:' + dest[0]) continue
  if (
    await access(source(file)).then(
      () => true,
      () => false,
    )
  ) {
    await sharp(source(file))
      .webp({ quality: 94 })
      .toFile(out + dest + '.webp')
  }
}
