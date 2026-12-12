import { createEngine } from './engine'
import { actors, clamp, initialProject, places, pad } from './story'
import { models, maps, mapAt, shotAt, edit, beat, duration } from './score'
import { lettering } from './lyrics'
const lime = '#c1f858',
  white = '#fff9eb'
const sat = (x) => clamp(x, 0, 1)
const ease = (x) => 1 - (1 - sat(x)) ** 3
async function picture(name) {
  const img = new Image()
  img.src = './media/' + name
  await img.decode()
  return img
}
const channels = ['photo', 'depth', 'normal', 'mask', 'layer2', 'layer1', 'layer0', 'gi']
const stages = [
  'Source plate',
  'Depth',
  'Surface normals',
  'Material IDs',
  'Background',
  'Midground',
  'Foreground',
  'Indirect light',
  'Projected mesh',
  'Live composite',
]
// Show every pass of each actual location. The first build has four more beats.
const marks = [
  [0, 2, 4, 6, 8, 9, 10, 12, 14, 16],
  [0, 2, 4, 5, 6, 7, 8, 9, 10, 12],
  [0, 2, 4, 5, 6, 7, 8, 9, 10, 12],
]
export async function createReel(canvas, width) {
  const stage = document.createElement('canvas')
  const [engine, refs, sets] = await Promise.all([
    createEngine(stage),
    Promise.all(actors.map((_, i) => picture(i + '-cast.webp'))),
    Promise.all(
      places.map((_, i) =>
        Promise.all(channels.map((k) => picture(i + '-' + k + (k === 'gi' ? '.png' : '.webp')))),
      ),
    ),
    document.fonts.load('italic 800 120px "Barlow Condensed"'),
    document.fonts.load('750 24px "Inter Variable"'),
  ])
  engine.size(width)
  canvas.width = width
  canvas.height = (width * 9) / 16
  const ctx = canvas.getContext('2d', { alpha: false })
  ctx.scale(width / 1280, width / 1280)
  const sing = lettering(ctx, width, engine)
  let enabled = true
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function type(str, x, y, size, color = white, mono = false) {
    ctx.fillStyle = color
    ctx.font = mono ? 'bold ' + size + 'px monospace' : 'italic 800 ' + size + 'px "Barlow Condensed"'
    ctx.fillText(str.toUpperCase(), x, y)
  }
  function photo(img, z = 1, c = ctx) {
    c.drawImage(img, 640 * (1 - z), 360 * (1 - z), 1280 * z, 720 * z)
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
    if (t >= 3.67) {
      const idx = t < 4.23 ? 5 : 2
      engine.render(base[idx], idx === 5 ? 2 + t - 3.67 : t - 4)
      photo(stage, idx === 2 ? 1.25 : 1.1)
      if (enabled) sing(t, 'car', { zoom: 1.25 })
      return
    }
    engine.render({ ...base[0], seconds: 4, tilt: 0 }, t, false, idle)
    photo(stage)
    wash(710, 0, 1200, 0, '#12091300', '#12091358')
    ctx.save()
    ctx.translate(728 - 10 * t, 130 + 6 * t)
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
    const mode = d < beat ? 'source' : d < 2 * beat ? 'wire' : d > 6 * beat ? 'detail' : 'model'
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
    wash(0, 0, 704, 0, '#08090efa', '#08090e00')
    if (enabled) {
      // No depth exists for the flat reference. Keep the lyric in its negative space.
      if (mode === 'source') {
        ctx.save()
        ctx.scale(0.48, 0.48)
        ctx.translate(34, 170)
        sing(t, 'studio', { source: true })
        ctx.restore()
      } else
        sing(
          t,
          'studio',
          i === 2
            ? { y: 330, x: 578 }
            : i === 1 && t < 10.8
              ? { y: 297, x: 387, max: 701 }
              : {
                  y: 306,
                  x: mode === 'detail' ? 381 : 478,
                  max: mode === 'detail' ? 677 : 867,
                  scale: mode === 'detail' ? 0.82 : 1,
                },
        )
    }
    rect(68, 97, 51, 5, lime)
    type('ASSET   /   0' + (i + 1), 68, 138, 19, lime, true)
    type(actors[i], 61, 494, 105)
    type(
      i === 2 ? 'VEHICLE    /    4.45 M' : 'CHARACTER    /    ' + (i ? '1.74' : '1.84') + ' M',
      70,
      536,
      18,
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
    flash(0.27 * (1 - sat((d - 2 * beat) / 0.105)) * (d >= 2 * beat))
  }
  function breakdown(t) {
    const i = mapAt(t),
      timing = marks[i],
      local = t - maps[i],
      layers = sets[i]
    const j = timing.findLastIndex((p) => local >= p * beat)
    const d = local - timing[j] * beat
    if (j < 4) {
      const z = 1 + local * 0.022
      if (j) photo(layers[j - 1], z)
      const x = j ? ease(d / (beat * 0.84)) * 1280 : 1280
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, x, 720)
      ctx.clip()
      photo(layers[j], z)
      ctx.restore()
      if (x < 1280) rect(x, 0, 4, 720, lime)
    } else if (j < 7) {
      for (let k = 4; k <= j; k++) photo(layers[k], 1 + 0.09 * (1 - ease((local - timing[k] * beat) / 0.46)))
    } else if (j === 7) {
      photo(layers[7], 1 + 0.04 * d)
      ctx.globalAlpha = 0.37
      photo(layers[0])
      ctx.globalAlpha = 1
    } else {
      const hero = base[[0, 3, 7][i]],
        mesh = j === 8
      const elapsed = local - timing[8] * beat
      const s = {
        ...hero,
        place: i,
        pose: mesh ? 0 : hero.pose,
        cast: mesh ? hero.cast.map((a) => ({ ...a, show: false })) : hero.cast,
        move: 2,
        speed: 43,
        depth: 85,
        seconds: maps[i + 1] - maps[i] - timing[8] * beat,
        zoom: 120,
        tilt: -7,
        grid: mesh ? 0.78 : 0,
        weather: mesh ? 0 : [1, 5, 4][i],
        amount: mesh ? 70 : 67,
        night: mesh ? 0 : [19, 28, 0][i],
      }
      engine.render(s, elapsed)
      photo(stage)
    }
    if (enabled) {
      if (j === 9) sing(t, 'people')
      else
        sing(t, 'map', { mask: j === 6 ? (c) => photo(layers[6], 1 + 0.09 * (1 - ease(d / 0.46)), c) : null })
    }
    wash(0, 375, 0, 720, '#07081100', '#080815ed')
    rect(64, 525, 40, 4, lime)
    type('0' + (i + 1) + ' / 03    ' + places[i], 119, 533, 20, lime, true)
    type(stages[j], 57 + 20 * (1 - ease(d * 6)), 630, 102)
    for (let k = 0; k < 10; k++) rect(66 + k * 115, 668, 106, 3, k <= j ? lime : '#ffffff42')
  }
  let zoom = 1
  function draw(t, preview = false, idle = 0) {
    const cue = shotAt(t)
    if (!cue) {
      if (t < models[0]) intro(t, idle)
      else if (t < maps[0]) solo(t, idle)
      else breakdown(t)
      return
    }
    const { start, index } = cue,
      local = t - start,
      s = shots[index]
    engine.render(s, local, preview, idle)
    const punch = [49.64, 56.37, 64.2, 68.71, 72.06, 80.99, 88.88, 97.85, 103.45, 107.94].some(
      (mark) => t >= mark && t < mark + beat,
    )
    zoom = punch && !preview ? 1.155 : 1
    photo(stage, zoom)
    if (preview) return
    const people = s.pose || s.cast[0].show || s.cast[1].show
    if (enabled) {
      const y = people
        ? [312, 263, 0, 311, 0, 248, 326, 322, 267, 0, 312, 304, 0, 0, 289, 329, 0, 309][index] || 296
        : 444
      sing(t, people ? 'people' : 'car', { zoom, y })
    }
    if ([0, 5, 9, 13].includes(index)) flash(0.42 * (1 - sat(local / 0.16)))
    if (t > duration - 0.43) rect(0, 0, 1280, 720, 'rgba(7,7,10,' + sat((t - duration + 0.43) / 0.38) + ')')
  }
  return {
    draw,
    shots,
    setLyrics: (on) => (enabled = on),
    measure: (x, y) => engine.measure(0.5 + (x - 0.5) / zoom, 0.5 + (y - 0.5) / zoom),
  }
}
