import { createEngine } from './engine'
import { actors, clamp, initialProject } from './story'
import { models, passes, shotAt, edit } from './score'

const lime = '#c1f858',
  white = '#fff9eb'
const sat = (x) => clamp(x, 0, 1)
const ease = (x) => 1 - (1 - sat(x)) ** 3
const picture = async (name) => {
  const img = new Image()
  img.src = './media/' + name
  await img.decode()
  return img
}
export async function createReel(canvas, width) {
  const stage = document.createElement('canvas')
  const [engine, refs, layers] = await Promise.all([
    createEngine(stage),
    Promise.all([0, 1, 2].map((i) => picture(i + '-cast.webp'))),
    Promise.all(
      passes.slice(0, 9).map(([, , , i, key]) => picture(i + '-' + key + (key === 'gi' ? '.png' : '.webp'))),
    ),
    document.fonts.load('italic 800 120px "Barlow Condensed"'),
  ])
  engine.size(width)
  canvas.width = width
  canvas.height = (width * 9) / 16
  const ctx = canvas.getContext('2d', { alpha: false })
  ctx.scale(width / 1280, width / 1280)
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function type(str, x, y, size, color = white, mono = false) {
    ctx.fillStyle = color
    ctx.font = mono ? 'bold ' + size + 'px monospace' : 'italic 800 ' + size + 'px "Barlow Condensed"'
    ctx.fillText(str.toUpperCase(), x, y)
  }
  function photo(img, z = 1) {
    ctx.drawImage(img, 640 * (1 - z), 360 * (1 - z), 1280 * z, 720 * z)
  }
  function wash(x, y, x2, y2, from, to) {
    const g = ctx.createLinearGradient(x, y, x2, y2)
    g.addColorStop(0, from)
    g.addColorStop(1, to)
    rect(0, 0, 1280, 720, g)
  }
  function flash(value) {
    if (value > 0) rect(0, 0, 1280, 720, 'rgba(255,241,220,' + value + ')')
  }
  const base = initialProject().shots
  const shots = structuredClone(base)
  for (const { index, start, end } of edit) shots[index].seconds = end - start
  function intro(t, idle) {
    if (t >= 2.54) {
      const idx = t < 2.96 ? 5 : 2
      engine.render(base[idx], idx === 5 ? 2 + t - 2.54 : t - 2.74)
      photo(stage, idx === 2 ? 1.25 : 1.1)
      return
    }
    engine.render({ ...base[0], seconds: 4 }, t, false, idle)
    photo(stage)
    wash(710, 0, 1200, 0, '#12091300', '#12091358')
    ctx.save()
    ctx.translate(728 - 12 * t, 130 + 10 * t)
    ctx.rotate(-0.075)
    type('C U T L I N E    /    0 1', 28, -12, 17, white, true)
    type('Sunset', 0, 133, 171)
    type('Run', 118 + 36 * (1 - ease(t * 2)), 261, 178, lime)
    ctx.restore()
  }
  function solo(t, idle) {
    const i = models.findLastIndex((s) => t >= s)
    const d = t - models[i],
      u = d / (models[i + 1] - models[i])
    const mode = d < 0.415 ? 'source' : d < 0.835 ? 'wire' : d > 2.51 ? 'detail' : 'model'
    engine.studio(i, u, mode, idle)
    photo(stage)
    if (mode === 'source') {
      rect(0, 0, 1280, 720, '#e6e5e3')
      const img = refs[i],
        h = 692 + 60 * d,
        w = (h * img.width) / img.height
      ctx.globalCompositeOperation = 'multiply'
      ctx.drawImage(img, 849 - w / 2, 360 - h / 2, w, h)
      ctx.globalCompositeOperation = 'source-over'
    }
    wash(0, 0, 660, 0, '#08090ef9', '#08090e00')
    rect(68, 97, 51, 5, lime)
    type('ASSET   /   0' + (i + 1), 68, 142, 20, lime, true)
    type(actors[i], 54 + 28 * (1 - ease(d * 4)), i === 2 ? 407 : 435, i === 2 ? 153 : 192)
    type(
      i === 2 ? 'VEHICLE    /    4.45 M' : 'CHARACTER    /    ' + (i ? '1.74' : '1.84') + ' M',
      71,
      486,
      19,
      white,
      true,
    )
    const tags = ['Image', 'Clay', 'Texture', 'Detail']
    tags.forEach((tag, k) => {
      const active = k === ['source', 'wire', 'model', 'detail'].indexOf(mode)
      rect(70 + 118 * k, 600, 105, 3, active ? lime : '#ffffff30')
      type(tag, 70 + 118 * k, 633, 17, active ? lime : '#d2cfc8', true)
    })
    for (const x of [619, 1197])
      for (const y of [103, 606]) {
        rect(x - 8, y, 17, 1, white)
        rect(x, y - 8, 1, 17, white)
      }
    flash(0.27 * (1 - sat((d - 0.835) / 0.105)) * (d >= 0.835))
  }
  function breakdown(t) {
    const j = passes.findLastIndex((p) => p[0] <= t)
    const [start, name, sub, i] = passes[j]
    const d = t - start
    if (j < 4) {
      const z = 1 + (t - passes[0][0]) * 0.026
      if (j) photo(layers[j - 1], z)
      const x = j ? ease(d / 0.37) * 1280 : 1280
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, x, 720)
      ctx.clip()
      photo(layers[j], z)
      ctx.restore()
      if (x < 1280) rect(x, 0, 4, 720, lime)
    } else if (j < 7) {
      for (let k = 4; k <= j; k++) photo(layers[k], 1 + 0.073 * (1 - ease((t - passes[k][0]) / 0.36)))
    } else if (j === 7) {
      photo(layers[7], 1 + 0.1 * d)
      ctx.globalAlpha = 0.33
      photo(layers[8])
      ctx.globalAlpha = 1
    } else if (j === 8) {
      photo(layers[8], 1.07 - 0.07 * ease(d))
    } else {
      engine.render(base[i], i === 4 ? d + 0.39 : d + 1.2)
      photo(stage, 1 + 0.08 * (1 - ease(d / 0.43)))
    }
    wash(0, 325, 0, 720, '#09090e00', '#09090edb')
    rect(65, 534, 34, 4, lime)
    type('PASS  ' + String(j + 1).padStart(2, '0') + '    /    ' + sub, 116, 542, 20, lime, true)
    type(name, 57 + 20 * (1 - ease(d * 6)), 654, 123)
  }
  let zoom = 1
  function draw(t, preview = false, idle = 0) {
    const cue = shotAt(t)
    if (!cue) {
      if (t < models[0]) intro(t, idle)
      else if (t < passes[0][0]) solo(t, idle)
      else breakdown(t)
      return
    }
    const { start, index } = cue
    const local = t - start
    engine.render(shots[index], local, preview, idle)
    // Inserts on the snare: punch into the taillights, then back to the wide.
    const punch = (t >= 30.23 && t < 31.07) || (t >= 35.27 && t < 35.68) || (t >= 36.95 && t < 37.83)
    zoom = punch && !preview ? 1.24 : 1
    photo(stage, zoom)
    if (preview) return
    if (index === 0) flash(0.57 * (1 - sat(local / 0.17)))
    if (t > 51.04) {
      const a = ease((t - 51.04) / 1.75)
      rect(0, 0, 1280, 720, 'rgba(11,11,13,' + a + ')')
      ctx.save()
      ctx.globalAlpha = a * sat((53.96 - t) / 0.45)
      ctx.translate(640, 360)
      ctx.rotate(-0.06)
      ctx.textAlign = 'right'
      type('Sunset', 72, 46, 150)
      ctx.textAlign = 'left'
      type('Run', 95, 46, 150, lime)
      ctx.textAlign = 'center'
      type('C U T L I N E    /    L O W   B E A M S', 0, 112, 17, white, true)
      ctx.restore()
    }
  }
  return { draw, shots, measure: (x, y) => engine.measure(0.5 + (x - 0.5) / zoom, 0.5 + (y - 0.5) / zoom) }
}
