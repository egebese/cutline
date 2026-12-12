import { pairDefaults } from './poses.js'
export const places = ['Palm Boulevard', 'Port Azure', 'Neon Diner']
export const actors = ['Nico', 'Maya', 'Viper GT']
export const climates = ['Clear', 'Rain', 'Snow', 'Fog', 'Flood', 'Lightning']
export const moves = ['Push in', 'Pull back', 'Slide right', 'Slide left', 'Arc', 'Locked']
export const pad = (n) => String(n).padStart(2, '0')
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n))
export const timecode = (t) => pad(Math.floor(t / 60)) + ':' + pad(Math.floor(t % 60))
const cast = (x, d, a, drive = 0) => ({ x, d, a, drive, show: true })
export const carDefaults = { burnout: 85, exhaust: 38, lamps: 80, headlights: 80 }
export const photoDefaults = {
  depth: 62,
  aperture: 44,
  contrast: 52,
  saturation: 50,
  warmth: 50,
  shadows: 50,
  highlights: 50,
  clarity: 32,
  air: 18,
}
const scene = (name, place, seconds, weather, move, cast, extra = {}) => ({
  name,
  place,
  seconds,
  weather,
  move,
  cast: cast.map((a, i) => ({
    ...(i === 2 ? carDefaults : {}),
    ...(a || { ...defaultActor(i), show: false }),
  })),
  amount: 70,
  night: 0,
  exposure: 50,
  zoom: 112,
  pan: 0,
  tilt: 0,
  speed: 50,

  focus: 0,
  grain: 20,
  ...photoDefaults,
  ...pairDefaults,
  ...extra,
})
export function defaultActor(i) {
  return [cast(-1, 4, 30), cast(1, 4, -30), cast(0, 7, 40)][i]
}
export function initialProject() {
  return {
    name: 'Sunset Run',
    track: 'low-beams',
    shots: [
      scene('Sunset', 0, 6, 0, 0, [cast(-0.89, 2.55, 144), cast(-0.1, 2.8, 155), cast(1.03, 6.45, 213)], {
        pose: 1,
        pairX: -0.65,
        pairD: 2.65,
        pairAngle: 10,
        amount: 78,
      }),
      scene('Reunion', 2, 5, 0, 2, [cast(-0.87, 3.45, 66), cast(0.7, 3.85, -58), cast(0.5, 8, 136)], {
        pose: 4,
        pairX: -0.25,
        pairD: 2.5,
        pairAngle: 4,
        zoom: 156,
        tilt: -6,
        speed: 27,
      }),
      scene('Launch', 0, 4, 1, 3, [null, null, cast(0, 6.3, 179, 6)], { night: 30, zoom: 132 }),
      scene('The docks', 1, 6, 3, 0, [cast(0.3, 3.3, 26), cast(1.1, 3.35, -23), cast(-1.9, 9, 148)], {
        pose: 3,
        pairX: 0.55,
        pairD: 3.05,
        pairAngle: 14,
        zoom: 128,
        amount: 60,
      }),
      scene('Pursuit', 1, 5, 5, 4, [null, null, cast(-0.35, 8, 5, -2.5)], { zoom: 135, amount: 85 }),
      scene('Last chance', 2, 5, 1, 1, [cast(-0.1, 2.7, 16), cast(0.7, 2.92, -34), cast(1.6, 7, 65)], {
        pose: 4,
        pairAngle: -12,
        pairD: 2.3,
        pairX: -0.05,
        zoom: 163,
        tilt: -9,
        focus: 0,
      }),
      scene('Whiteout', 0, 6, 2, 2, [cast(-0.4, 3.55, 32), cast(0.4, 3.2, -27), cast(-1.2, 7, 116)], {
        pose: 1,
        pairX: 0.5,
        pairD: 3.25,
        pairAngle: 168,
        speed: 25,
        night: 72,
        zoom: 125,
        focus: 0,
      }),
      scene('After the rain', 2, 5, 4, 3, [cast(-2.3, 4.4, 120), cast(1.4, 5.5, -110), cast(0.2, 8.8, 54)], {
        amount: 49,
        pose: 2,
        pairD: 3.15,
        pairX: -0.4,
        pairAngle: 18,
        zoom: 128,
        speed: 32,
      }),
      scene('Farewell', 2, 5, 3, 4, [cast(0.9, 3.8, -60), cast(-0.6, 2.85, 125), null], {
        pose: 2,
        pairD: 2.45,
        pairX: 0.05,
        pairAngle: -10,
        zoom: 175,
        tilt: -10,
        speed: 36,
        amount: 42,
      }),
      scene('The drive', 0, 7, 0, 1, [null, null, cast(0, 6.5, 180, 13)], { zoom: 123 }),
    ],
  }
}
