import './style.css'
import { icon } from './icons'
import { layout, panel } from './ui'
import { chapters, edit, duration, shotAt, chapterAt, models, maps, mapAt } from './score'
import { timecode, clamp } from './story'
import { foley } from './foley'
const $ = (s) => document.querySelector(s)
$('#app').innerHTML = layout
const player = $('#player'),
  screen = $('#screen'),
  film = $('#film'),
  scrub = $('#scrub'),
  aside = $('aside')
const music = new Audio('./music/lose-ourselves-tonight.m4a')
music.preload = 'auto'
music.volume = 0.83
let reel,
  defaults,
  clock = music,
  tab = 0,
  preview = false,
  time = 0,
  frame,
  active = -1,
  last = -1,
  context,
  sfx,
  soundIndex = -1
const controls = () => !aside.hidden
const isDepth = () => controls() && tab === 1 && preview
function state(id, label, glyph) {
  const el = $(id)
  el.title = label
  el.setAttribute('aria-label', label)
  el.innerHTML = icon(glyph, 18)
}
function sound(stop = false) {
  const cue = shotAt(time)
  if (!context || clock !== music) return
  const index = stop || music.paused || music.muted || !cue ? -1 : cue.index
  if (soundIndex === index) return
  sfx?.stop()
  sfx = null
  soundIndex = index
  if (index < 0) return
  sfx = context.createBufferSource()
  sfx.buffer = foley(reel.shots[index])
  sfx.connect(context.destination)
  sfx.start(0, Math.max(0, music.currentTime - cue.start))
}
function refresh(keep = false) {
  if (!controls()) return
  const top = keep ? $('#settings')?.scrollTop : 0
  aside.innerHTML = panel(reel.shots, shotAt(time).index, tab, preview)
  $('#settings').scrollTop = top
  screen.classList.toggle('focus', tab === 1)
}
function togglePanel(open) {
  if (open) {
    if (!reel) return
    pause()
    if (!shotAt(time) || time > duration - 0.5) seek(edit[0].start + 0.5)
  }
  aside.hidden = !open
  $('#tune').setAttribute('aria-expanded', open)
  screen.classList.toggle('focus', open && tab === 1)
  refresh()
  draw()
}
let played = 0
const bars = [...document.querySelectorAll('.bars i')]
function draw() {
  const cue = shotAt(time)
  if (!cue && controls()) {
    aside.hidden = true
    $('#tune').setAttribute('aria-expanded', 'false')
    screen.classList.remove('focus')
  }
  if (cue?.index !== last) {
    last = cue?.index
    refresh()
  }
  reel?.draw(time, isDepth())
  scrub.value = time
  $('#now').textContent = timecode(time)
  $('.bars').style.setProperty('--progress', (time / duration) * 100 + '%')
  const mark = Math.round((time / duration) * bars.length)
  while (played < mark) bars[played++].classList.add('played')
  while (played > mark) bars[--played].classList.remove('played')
  const ch = chapterAt(time)
  const currentMap = mapAt(time)
  if (ch === 2)
    document.querySelectorAll('[data-map]').forEach((b, i) => {
      if (b.getAttribute('aria-current') !== String(i === currentMap))
        b.setAttribute('aria-current', i === currentMap)
    })
  $('#maps').hidden = ch !== 2
  if (ch !== active) {
    active = ch
    document.querySelectorAll('.chapter').forEach((el, i) => el.setAttribute('aria-current', ch === i))
  }
  sound()
}
let fadeTimer
function showTransport() {
  player.classList.add('show')
  clearTimeout(fadeTimer)
  if (!clock.paused) fadeTimer = setTimeout(() => player.classList.remove('show'), 2000)
}
player.onpointermove = showTransport
function tick() {
  time = Math.min(duration, clock.currentTime)
  draw()
  if (!clock.paused) frame = requestAnimationFrame(tick)
}
function pause() {
  clock.pause()
  showTransport()
  cancelAnimationFrame(frame)
  sound(true)
  state('#play', 'Play', 'Play')
}
function seek(t) {
  time = clamp(t, 0, duration)
  sound(true)
  clock.currentTime = time
  draw()
}
async function play() {
  if (!clock.paused) {
    pause()
    return
  }
  if (time >= duration - 0.05) seek(0)
  if (clock === music && window.AudioContext) {
    context ??= new AudioContext()
    context.resume()
  }
  try {
    await clock.play()
    showTransport()
    state('#play', 'Pause', 'Pause')
    cancelAnimationFrame(frame)
    tick()
  } catch (e) {
    if (e.name !== 'AbortError') fallback()
  }
}
function jump(n) {
  pause()
  if (n >= 3 && n < chapters.length) seek(chapters[n][1] + 0.25)
  else seek(chapters[clamp(n, 0, 3)][1])
}
function step(n) {
  const stops = [...chapters.slice(0, 2).map((c) => c[1]), ...maps.slice(0, -1), ...edit.map((c) => c.start)]
  const dest = n > 0 ? stops.find((t) => t > time + 0.05) : stops.findLast((t) => t < time - 0.3)
  seek(dest === undefined ? 0 : dest)
}
function onEnd() {
  pause()
  time = duration
  draw()
  state('#play', 'Replay', 'RotateCcw')
}
function fallback() {
  if (clock !== music) return
  pause()
  reel = null
  aside.hidden = true
  $('#tune').hidden = true
  $('#lyrics').hidden = true
  const video = document.createElement('video')
  video.playsInline = true
  video.preload = 'auto'
  video.src = './sunset-run.mp4?v=clean-assets'
  video.poster = './stills/cover.webp'
  video.muted = music.muted
  screen.replaceChildren(video)
  clock = video
  clock.onended = onEnd
  clock.currentTime = time
  screen.classList.remove('focus')
  $('#play').disabled = false
  $('#play').title = 'Play video'
  draw()
}
async function setup() {
  $('#tune').disabled = true
  $('#lyrics').disabled = true
  $('#play').disabled = true
  try {
    if (!document.createElement('canvas').getContext('webgl2')) return fallback()
    const { createReel } = await import('./reel')
    const width = innerWidth < 720 ? 864 : innerWidth > 1650 ? 1600 : 1280
    reel = await createReel(film, width)
    defaults = structuredClone(reel.shots)
    draw()
    $('#load').remove()
    $('#play').disabled = false
    $('#tune').disabled = false
    $('#lyrics').disabled = false
    music.onended = onEnd
    music.onerror = fallback
    if (music.error) fallback()
    setInterval(() => {
      if (!reel || document.hidden || !clock.paused || isDepth() || time > duration - 0.5) return
      const car = reel.shots[shotAt(time)?.index]?.cast[2]
      if (
        time < 3.67 ||
        (time > models[2] + 1.12 && time < maps[0]) ||
        (car?.show && !car.drive && car.exhaust)
      ) {
        reel.draw(time, false, performance.now() / 1000)
      }
    }, 83)
  } catch (error) {
    console.warn('Live view unavailable. Using the film.', error.message)
    fallback()
  }
}
$('#lyrics').onclick = () => {
  const on = $('#lyrics').getAttribute('aria-pressed') !== 'true'
  $('#lyrics').setAttribute('aria-pressed', on)
  reel.setLyrics(on)
  draw()
}
document.querySelectorAll('[data-map]').forEach((b, i) => (b.onclick = () => seek(maps[i] + 0.03)))
$('#scrub').oninput = () => seek(Number(scrub.value))
$('#play').onclick = play
$('#tune').onclick = () => togglePanel(!controls())
$('#prev').onclick = () => step(-1)
$('#next').onclick = () => step(1)
$('#volume').onclick = () => {
  clock.muted = !clock.muted
  sound()
  state('#volume', clock.muted ? 'Unmute' : 'Mute', clock.muted ? 'VolumeX' : 'Volume2')
}
$('#full').onclick = async () => {
  showTransport()
  if (controls()) togglePanel(false)
  if (document.fullscreenElement) await document.exitFullscreen()
  else if (player.requestFullscreen) await player.requestFullscreen()
  else {
    player.classList.toggle('expanded')
    const on = player.classList.contains('expanded')
    state('#full', on ? 'Exit full screen' : 'Full screen', on ? 'Minimize' : 'Maximize')
  }
}
document.onfullscreenchange = () =>
  state(
    '#full',
    document.fullscreenElement ? 'Exit full screen' : 'Full screen',
    document.fullscreenElement ? 'Minimize' : 'Maximize',
  )
screen.onclick = (e) => {
  if ($('#play').disabled) return
  if (!controls() || tab !== 1) return play()
  pause()
  const b = film.getBoundingClientRect()
  reel.shots[last].focus = reel.measure((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height)
  refresh(true)
  draw()
}
document.querySelectorAll('.chapter').forEach(
  (el, i) =>
    (el.onclick = () => {
      const wasPlaying = !clock.paused
      jump(i)
      if (wasPlaying) play()
    }),
)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && controls()) togglePanel(false)
  if (e.ctrlKey || e.altKey || e.metaKey || e.target.matches('input,select') || $('#play').disabled) return
  if (e.code === 'Space' && !e.target.matches('button:focus-visible')) {
    e.preventDefault()
    play()
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    step(e.key === 'ArrowLeft' ? -1 : 1)
  }
})
aside.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  if (b.id === 'close') return togglePanel(false)
  if (b.dataset.tab !== undefined) {
    tab = Number(b.dataset.tab)
    refresh()
    draw()
    return
  }
  pause()
  if (b.id === 'reset') {
    reel.shots[last] = structuredClone(defaults[last])
    preview = false
  }
  if (b.dataset.weather !== undefined) reel.shots[last].weather = Number(b.dataset.weather)
  refresh()
  draw()
})
aside.addEventListener('input', (e) => {
  const el = e.target,
    s = reel.shots[last],
    { field, index, show } = el.dataset
  pause()
  if (el.id === 'shot') return seek(edit[el.value].start + 0.5)
  if (field) {
    const obj = index === '-1' ? s : s.cast[index]
    obj[field] = Number(el.value)
    el.previousElementSibling.textContent = field === 'focus' && !obj[field] ? 'Auto' : el.value
  } else {
    if (show !== undefined) s.cast[show].show = el.checked
    if (el.id === 'depth') preview = el.checked
    if (['move', 'pose', 'place'].includes(el.id)) s[el.id] = Number(el.value)
    if (show !== undefined || el.id === 'pose') refresh(true)
  }
  draw()
})
setup()
