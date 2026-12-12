// Discharges and delayed thunder use the same irregular sequence on every seek.
const times = [0.875, 3.54, 7.12, 9.31, 14.2, 18.46, 21.3, 25.72, 28.53]
export function stormAt(t) {
  let id = 0
  while (id + 1 < times.length && times[id + 1] <= t) id++
  const age = t - times[id]
  const pulse = (start, decay) => (age < start ? 0 : Math.exp(-(age - start) * decay))
  const bolt = pulse(0, 14) + 0.72 * pulse(id % 2 ? 0.148 : 0.2, 17) + 0.12 * pulse(0.29, 14)
  const light = pulse(-0.068, 11) * 0.34 + pulse(0, 8) * 0.72 + pulse(id % 2 ? 0.148 : 0.2, 9) * 0.49
  return { id, bolt, light, thunder: age - (id % 2 ? 0.71 : 0.49) }
}
