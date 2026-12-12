import { cues } from './vocals'
import { beat } from './score'

const limit = (x) => Math.min(1, Math.max(0, x))
const ease = (x) => 1 - (1 - limit(x)) ** 4
const ivory = '#fff9ed',
  lime = '#c1f858'

// One transparent typography layer, cut out by the current meshes before compositing.
export function lettering(target, width, engine) {
  const layer = document.createElement('canvas')
  layer.width = width
  layer.height = (width * 9) / 16
  const c = layer.getContext('2d')
  c.scale(width / 1280, width / 1280)
  function label(str, x, y, size, max, color, outline = false, small = false) {
    c.save()
    c.textAlign = 'center'
    c.font = small ? '750 ' + size + 'px "Inter Variable"' : 'italic 800 ' + size + 'px "Barlow Condensed"'
    c.letterSpacing = (small ? 3.1 : -0.014 * size) + 'px'
    c.fillStyle = c.strokeStyle = color
    c.lineWidth = 1.65
    c.shadowColor = '#100819bc'
    c.shadowBlur = size * 0.11
    c.shadowOffsetY = size * 0.024
    if (outline) c.strokeText(str.toUpperCase(), x, y, max)
    else c.fillText(str.toUpperCase(), x, y, max)
    c.restore()
  }
  return (t, kind, options = {}) => {
    const cue = cues.find((l) => t >= l.start && t < l.end)
    if (!cue) return
    const { start, end, words, punch, tone, style } = cue
    const bits = words.split('|')
    const repeat = bits.length > 1 && bits[0].toLowerCase() === bits[1].toLowerCase()
    const pos = punch.filter((n) => t >= n).length
    const age = t - (punch[pos - 1] ?? start)
    const enter = ease(age / 0.16),
      life = (t - start) / (end - start)
    const studio = kind === 'studio',
      flat = kind === 'map',
      car = kind === 'car'
    const color = tone === 'fire' ? '#ff835d' : tone === 'sun' ? '#ffdb84' : lime
    const pulse = Math.exp((-6 * ((t - 29.46 + beat * 100) % beat)) / beat)
    const slide = (pos % 2 ? 1 : -1) * (1 - enter) * 46
    let title = bits[0],
      minor = ''
    if (pos > 0 && !repeat) {
      title = bits[1]
      minor = bits[0]
      if (style === 'rap') {
        const split = title.split(', ')
        title = split[0]
        if (pos === 2 && split[1]) {
          minor += ', ' + title
          title = split[1]
        }
      }
    }
    const long = title.length > 13
    const max = options.max ?? (studio ? 1090 : flat ? 1050 : 1125)
    const size =
      (options.scale ?? 1) *
      (car ? 271 : studio ? 209 : flat ? 158 : 228) *
      (long ? 0.71 : 1) *
      (1 + 0.026 * pulse + 0.045 * (1 - enter))
    const y = options.y ?? (car ? 444 : studio ? 307 : flat ? 245 : 296)
    const x = (options.x ?? (studio ? 578 : 640)) + slide + 14 * (life - 0.5)
    const top = y - size * 0.69
    c.clearRect(0, 0, 1280, 720)
    c.save()
    c.globalAlpha = limit((t - start) / 0.08) * limit((end - t) / 0.1)
    const shade = c.createLinearGradient(0, Math.max(0, top - 110), 0, y + 114)
    shade.addColorStop(0, '#07051200')
    shade.addColorStop(0.25, '#0a081c69')
    shade.addColorStop(0.64, '#09061364')
    shade.addColorStop(1, '#0a051700')
    c.fillStyle = shade
    c.fillRect(0, 0, 1280, 720)
    c.translate(x, y)
    c.rotate(studio ? -0.034 : car ? -0.048 : -0.023)
    if (minor) label(minor, 0, -size * 0.724 - 9, 24, 850, ivory, false, true)
    if (repeat || style === 'vocal') {
      c.save()
      c.globalAlpha *= 0.71
      label(title, 4, 12 + 7 * pulse, size, max, pos ? ivory : color, true)
      c.restore()
    }
    label(title, 0, 0, size, max, (pos > 0 && repeat) || minor ? color : ivory)
    c.restore()
    if (kind !== 'map' && !options.source) engine.erase(c, options.zoom || 1, studio)
    if (options.mask) {
      c.save()
      c.globalCompositeOperation = 'destination-out'
      options.mask(c)
      c.restore()
    }
    target.drawImage(layer, 0, 0, 1280, 720)
  }
}
