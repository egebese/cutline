// A shot can be scrubbed in either direction. Integrate the launch analytically.
const sat = (x) => Math.max(0, Math.min(1, x))
const ease = (x) => sat(x) ** 2 * (3 - 2 * sat(x))
export function driveAt({ drive, burnout }, seconds, t) {
  const u = sat(t / seconds)
  const launch = drive > 0 ? (Math.min(1, drive / 3) * burnout) / 100 : 0
  const span = Math.min(1, seconds / 3)
  const age = t / span
  const brake = drive > 0 ? 1 - ease((age - 0.18) / 0.23) : drive < 0 ? ease((u - 0.67) / 0.19) : 0
  const slip = launch * ease((age - 0.15) / 0.28) * (1 - ease((age - 1.02) / 0.76))
  const extraTurns = launch * span * 16.7 * ease((age - 0.15) / 1.58)
  const delay = drive > 0 ? 0.34 * span : 0
  const phase = sat((t - delay) / (seconds - delay))
  const travel = drive * (drive < 0 ? u * (2 - u) : phase * phase)
  const speed = (2 * Math.abs(drive) * (drive < 0 ? 1 - u : phase)) / (seconds - delay)
  return { brake, slip, extraTurns, travel, speed }
}
