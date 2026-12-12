import * as T from 'three'

const { smoothstep: smooth } = T.MathUtils
const vec = (x, y, z) => new T.Vector3(x, y, z)

// Coordinates measured in the two neutral Tripo bind poses. X forward, Y up.
export function rigHuman(original, person) {
  const geo = original.geometry,
    pos = geo.attributes.position
  const mesh = new T.SkinnedMesh(geo, original.material)
  mesh.frustumCulled = false
  const bones = []
  const joint = (name, parent, point) => {
    const bone = new T.Bone()
    bone.name = name
    bone.position.copy(point)
    if (parent) bone.position.sub(parent.rest)
    ;(parent?.bone || mesh).add(bone)
    const result = { bone, rest: point, index: bones.length }
    bones.push(bone)
    return result
  }
  const pelvis = joint('Pelvis', null, vec(-0.01, -0.016, 0))
  const torso = joint('Spine', pelvis, vec(-0.013, 0.046, 0))
  const neck = joint('Neck', torso, vec(-0.014, person ? 0.289 : 0.317, 0))
  const head = joint('Head', neck, vec(0.001, person ? 0.338 : 0.373, 0))
  // Preserve both models' relaxed arms and hands in their original shape.
  // Only the upper chest, neck and head move. Feet remain planted.
  const indices = new Uint16Array(pos.count * 4)
  const weights = new Float32Array(pos.count * 4)
  const joints = [pelvis.index, torso.index, neck.index, head.index]
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    const spine = smooth(y, torso.rest.y, neck.rest.y - 0.062)
    const chin = smooth(y, neck.rest.y - 0.008, neck.rest.y + 0.056)
    const skull = smooth(y, neck.rest.y + 0.007, neck.rest.y + 0.048)
    indices.set(joints, i * 4)
    weights[i * 4] = 1 - spine
    weights[i * 4 + 1] = spine - chin
    weights[i * 4 + 2] = chin * (1 - skull)
    weights[i * 4 + 3] = chin * skull
  }
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4))
  geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  mesh.bind(new T.Skeleton(bones))
  mesh.normalizeSkinWeights()
  const originalParent = original.parent
  originalParent.remove(original)
  originalParent.add(mesh)
  function animate(t, pose) {
    const clock = t * 1.93 + person * 1.36
    const { tilt = 0, nod = 0, turn = 0 } = pose || {}
    torso.bone.rotation.set(0, 0.005 * Math.sin(clock), 0.005 * Math.sin(clock))
    neck.bone.rotation.set(tilt * 0.36, turn * 0.32, nod * 0.35 + 0.006 * Math.cos(clock))
    head.bone.rotation.set(
      tilt * 0.64,
      turn * 0.68 + 0.024 * Math.sin(0.9 * t + person * 3.8),
      nod * 0.65 + 0.009 * Math.sin(clock * 0.8),
    )
  }
  return { mesh, animate }
}
