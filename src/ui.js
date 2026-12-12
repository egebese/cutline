import { icon } from './icons'
import { chapters, duration } from './score'
import { actors, places, moves, pad, climates, timecode } from './story'
import { poses } from './poses'
import waveform from './wave.json'

const repo = 'https://github.com/egebese/cutline'
export const button = (id, label, glyph, content = '') =>
  `<button id="${id}" title="${label}" aria-label="${label}">${icon(glyph, 18)}${content}</button>`
export const layout = `
<header>
  <div class="brand"><img src="./mark.svg" width="31" alt="">Cutline</div>
  <span class="divider"></span><h1>Sunset Run</h1>
  <a class="source" href="${repo}" target="_blank" rel="noopener">View on GitHub ${icon('ArrowUpRight', 16)}</a>
  ${button('tune', 'Scene controls', 'SlidersHorizontal', 'Scene controls')}
</header>
<div id="workspace">
<section id="player" aria-label="Sunset Run showreel">
<div id="screen">
<canvas id="film" width="1280" height="720" aria-label="Sunset Run, a real-time cinematic short"></canvas>
<div id="load">Loading scenes</div>
</div>
<div class="transport">
${button('play', 'Play', 'Play')}
${button('prev', 'Previous section', 'SkipBack')}
${button('next', 'Next section', 'SkipForward')}
<time id="now">00:00</time>
<div class="wave"><div class="bars">${waveform.map((v) => `<i style="height:${12 + 0.88 * v}%"></i>`).join('')}</div><input aria-label="Seek" id="scrub" step=".01" type="range" min="0" max="${duration}" value="0"></div>
<time>${timecode(Math.round(duration))}</time>
<button id="lyrics" aria-pressed="true" title="Toggle lyrics">Lyrics</button>
${button('volume', 'Mute', 'Volume2')}
${button('full', 'Full screen', 'Maximize')}
</div>
<nav aria-label="Chapters">${chapters.map(([name, start], i) => `<button class="chapter" data-chapter="${i}"><img src="./stills/${[0, 4, 10, 14][i]}.webp" alt=""><span><small>${timecode(start)}</small>${name}</span></button>`).join('')}</nav>
<div id="maps" hidden aria-label="Reconstructed locations">${places.map((place, i) => `<button data-map="${i}">${place}</button>`).join('')}</div>
</section>
<aside hidden></aside>
</div>
<footer>
<div>${icon('Music2', 15)} Lose Ourselves Tonight</div>
<a href="${repo}#how-it-works" target="_blank" rel="noopener">How it works ${icon('ArrowUpRight', 14)}</a>
<a href="./sunset-run.mp4?v=clean-assets" download="Sunset-Run.mp4">${icon('Download', 14)} Download MP4</a>
</footer>`

function select(id, label, n, list) {
  return `<label class="select">${label}<select id="${id}">${list.map((v, i) => `<option value="${i}" ${i === n ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`
}
export function panel(shots, index, tab, depth) {
  const s = shots[index]
  const field = (key, label, min = 0, max = 100, step = 1, i = -1) => {
    const v = (i === -1 ? s : s.cast[i])[key]
    return `<label class="slider">${label}<output>${key === 'focus' && !v ? 'Auto' : v}</output><input type="range" data-index="${i}" data-field="${key}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`
  }
  const tabs = ['Scene', 'Camera', 'Color', 'Cast']
  const weather = ['Sun', 'CloudRain', 'Snowflake', 'CloudFog', 'Waves', 'CloudLightning']
  const pages = [
    select('place', 'Location', s.place, places) +
      `<div class="weather">${climates.map((w, i) => `<button data-weather="${i}" aria-pressed="${s.weather === i}">${icon(weather[i], 19)}${w}</button>`).join('')}</div>` +
      field('amount', 'Intensity') +
      field('night', 'Night lighting') +
      field('depth', 'Scene depth') +
      field('air', 'Atmospheric haze'),
    select('move', 'Motion', s.move, moves) +
      field('speed', 'Motion speed') +
      field('zoom', 'Zoom', 100, 220) +
      field('pan', 'Horizontal', -24, 24) +
      field('tilt', 'Vertical', -24, 24) +
      field('aperture', 'Lens blur') +
      field('focus', 'Focus distance (m)', 0, 80, 0.1) +
      `<p>Click the image to focus. Set distance to zero for autofocus.</p><label class="toggle"><input type="checkbox" id="depth" ${depth ? 'checked' : ''}> View depth map</label>`,
    ['Exposure', 'Contrast', 'Saturation', 'Warmth', 'Shadows', 'Highlights', 'Clarity', 'Grain']
      .map((name) => field(name.toLowerCase(), name))
      .join(''),
    select(
      'pose',
      'Pose',
      s.pose,
      poses.map((p) => p.name),
    ) +
      (s.pose
        ? field('pairX', 'Pair position', -4, 4, 0.05) +
          field('pairD', 'Distance (m)', 1.5, 10, 0.05) +
          field('pairAngle', 'Angle', -180, 180)
        : '') +
      actors
        .map((name, i) => {
          if (s.pose && i < 2) return ''
          const a = s.cast[i],
            r = (key, label, min, max, step) => field(key, label, min, max, step, i)
          return (
            `<label class="toggle"><input type="checkbox" data-show="${i}" ${a.show ? 'checked' : ''}>${name}</label>` +
            (!a.show
              ? ''
              : r('x', 'Position', -6, 6, 0.05) +
                r('d', 'Distance (m)', i === 2 ? 4 : 1.5, 20, 0.05) +
                r('a', 'Angle', -180, 360, 1) +
                (i === 2
                  ? r('drive', 'Travel (m)', -3, 18, 0.1) +
                    r('burnout', 'Burnout') +
                    r('exhaust', 'Exhaust') +
                    r('headlights', 'Headlights') +
                    r('lamps', 'Tail lights')
                  : ''))
          )
        })
        .join(''),
  ]
  return `<div class="row"><strong>Scene controls</strong>${button('close', 'Close controls', 'X')}</div>
  ${select(
    'shot',
    'Shot',
    index,
    shots.map((s, i) => pad(i + 1) + ' / ' + s.name),
  )}
  <div class="tabs">${tabs.map((name, i) => `<button data-tab="${i}" aria-pressed="${i === tab}">${name}</button>`).join('')}</div>
  <div id="settings">${pages[tab]}</div>
  <div class="row last">${button('reset', 'Reset shot', 'RotateCcw', 'Reset shot')}<span>Session only</span></div>`
}
