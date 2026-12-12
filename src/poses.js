// Keep the preset indices stable for saved projects. Offsets are in metres,
// facing angles in degrees and head rotations in local radians.
export const poses = [
  { name: 'Independent' },
  {
    name: 'Side by side',
    people: [
      { x: -0.37, z: -0.025, a: 14, tilt: -0.046, nod: -0.057, turn: -0.08 },
      { x: 0.37, z: 0.025, a: -14, tilt: 0.063, nod: 0.018, turn: 0.16 },
    ],
  },
  {
    name: 'Face to face',
    people: [
      { x: -0.37, z: -0.015, a: 82, tilt: -0.028, nod: -0.168, turn: 0.102 },
      { x: 0.37, z: 0.015, a: -84, tilt: 0.038, nod: 0.142, turn: -0.15 },
    ],
  },
  {
    name: 'Staggered',
    people: [
      { x: -0.31, z: -0.22, a: 32, tilt: -0.042, nod: -0.072, turn: -0.25 },
      { x: 0.31, z: 0.22, a: -29, tilt: 0.033, nod: 0.031, turn: 0.22 },
    ],
  },
  {
    name: 'Eye contact',
    people: [
      { x: -0.39, z: -0.035, a: 51, tilt: -0.04, nod: -0.175, turn: 0.554 },
      { x: 0.39, z: 0.035, a: -56, tilt: 0.055, nod: 0.127, turn: -0.635 },
    ],
  },
]
export const pairDefaults = { pose: 0, pairX: 0, pairD: 3, pairAngle: 0 }
export function posedCast(s) {
  if (!s.pose) return s.cast
  const angle = (s.pairAngle * Math.PI) / 180,
    cos = Math.cos(angle),
    sin = Math.sin(angle)
  const people = poses[s.pose].people.map(({ x, z, a }) => ({
    show: true,
    x: s.pairX + cos * x + sin * z,
    d: s.pairD + sin * x - cos * z,
    a: s.pairAngle + a,
  }))
  return [...people, s.cast[2]]
}
