import { driveAt } from './drive'
import { stormAt } from './storm'

const cache = new Map()
const rate = 48000
const tau = 2 * Math.PI
// Procedural ambience and contacts share a sample clock with the music.
// Cache the last few cues, never a second complete copy of a long edit.
export function foley(shot) {
  const { seconds, weather, amount, cast } = shot
  const key = JSON.stringify([seconds, weather, amount, cast[2]])
  if (cache.has(key)) return cache.get(key)
  const length = Math.round(seconds * rate)
  const out = new AudioBuffer({ numberOfChannels: 2, sampleRate: rate, length })
  const rain = weather === 1 || weather === 5,
    ice = weather === 2
  const intensity = amount / 100
  for (let ch = 0; ch < 2; ch++) {
    const dest = out.getChannelData(ch)
    let seed = 73037 + 12340 * ch + weather
    const noise = () => {
      seed = (seed * 16807) % 2147483647
      return (2 * seed) / 2147483647 - 1
    }
    let bass = 0,
      mid = 0,
      high = 0,
      wind = 0,
      squeal = 0,
      rev = 0
    const vehicle = cast[2]
    if (weather || vehicle.show) {
      for (let i = 0; i < length; i++) {
        const t = i / rate
        const n = noise()
        bass += 0.014 * (n - bass)
        mid += 0.27 * (n - mid)
        high += 0.67 * (n - high)
        wind += 0.0001 * (noise() - wind)
        const gust = Math.max(0.18, 0.8 + wind * 31)
        let value = 0
        if (rain) {
          value += intensity * (0.12 * bass * gust + 0.029 * mid + 0.016 * (high - mid))
          if (weather === 5) {
            const age = stormAt(t).thunder
            if (age > 0)
              value +=
                (bass * 0.91 + Math.sin(2 * Math.PI * age * (54 - 10 * age)) * 0.046) *
                Math.exp(-age * 2.48) *
                Math.min(age * 39, 1) *
                intensity
          }
        } else if (ice || weather === 3) value += 0.11 * intensity * gust * bass
        if (vehicle.show) {
          const { slip, speed } = driveAt(vehicle, seconds, t)
          const rpm = Math.min(1.13, 0.11 + 0.016 * Math.sin(t * 6.3) + 0.86 * slip + speed * 0.188)
          squeal += (tau * (623 + 296 * slip + 17 * Math.sin(t * 62) + 103 * mid)) / rate
          const grip = rain ? 0.48 : ice ? 0.21 : 1
          value +=
            slip *
            grip *
            (0.021 * Math.sin(squeal) +
              0.009 * Math.sin(2.012 * squeal) +
              0.057 * (mid - bass) +
              0.009 * high)
          rev += (tau * (42 + 64 * rpm)) / rate
          value +=
            (0.021 * Math.sin(rev) +
              0.016 * Math.sin(rev * 2) +
              0.008 * Math.sin(rev * 3.01) +
              0.014 * bass) *
            (0.45 + rpm)
        }
        dest[i] = value
      }
    }
    if (rain) {
      // Individual pitched impacts over the filtered bed.
      for (let j = 0; j < seconds * 64 * intensity; j++) {
        const start = Math.floor((noise() * 0.5 + 0.5) * length)
        const tone = (tau * (1600 + noise() * 1070)) / rate
        const level = (0.004 + noise() * 0.004) * intensity
        for (let k = 0; k < 1380 && start + k < length; k++)
          dest[start + k] += Math.sin(tone * k * (1 + 0.00024 * k)) * level * Math.exp(-k / 277)
      }
    }
    for (let i = 0; i < length; i++) dest[i] *= Math.min(1, i / 2800, (length - i) / 3600)
  }
  if (cache.size >= 5) cache.delete(cache.keys().next().value)
  cache.set(key, out)
  return out
}
