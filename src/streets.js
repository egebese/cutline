import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Geometry in metres. Batch static pieces per finish, with world-locked paint wear.
export function streetFurniture(place, aggregate) {
  const group = new T.Group()
  const finishes = new Map()
  function part(geo, color, x, y, z, rotation = 0) {
    geo.rotateY(rotation).translate(x, y, z)
    if (!finishes.has(color)) finishes.set(color, [])
    finishes.get(color).push(geo)
  }
  const steel = 0x343538,
    paint = 0xe4a62e,
    zinc = 0x858486,
    white = 0xffecd0
  function box(x, y, z, w, h, d, color, angle = 0) {
    part(new T.BoxGeometry(w, h, d), color, x, y, z, angle)
  }
  function tube(x, y, z, r, h, c) {
    part(new T.CylinderGeometry(r, r, h, 18), c, x, y, z)
  }
  function bollard(x, z, h) {
    tube(x, 0.035, z, 0.134, 0.07, steel)
    tube(x, h / 2, z, 0.081, h, paint)
    tube(x, h, z, 0.082, 0.025, steel)
    tube(x, h - 0.1, z, 0.082, 0.047, white)
    tube(x, h - 0.2, z, 0.082, 0.074, steel)
    for (let i = 0; i < 4; i++)
      tube(x + 0.099 * Math.cos(i * 1.57), 0.074, z + 0.099 * Math.sin(i * 1.57), 0.012, 0.024, zinc)
  }
  if (place === 1) {
    // Gaps between the loading bay and the travel lane.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = side * 5.85,
          z = -8 - i * 3.2
        bollard(x, z, 1.03)
        if (i < 3) {
          for (let j = 0; j < 9; j++)
            box(x, 0.69, z - 0.1778 - j * 0.35556, 0.081, 0.105, 0.356, j % 2 ? steel : paint)
          box(x, 0.32, z - 1.6, 0.065, 0.065, 3.2, steel)
        }
      }
    }
  } else if (place === 2) {
    for (let i = 0; i < 3; i++) {
      const z = -11.5 - i * 2.9
      bollard(5.9, z + 0.85, 0.87)
      box(6.94, 0.082, z, 1.65, 0.164, 0.23, zinc)
      for (const side of [-1, 1]) box(6.94 + side * 0.53, 0.085, z + 0.116, 0.26, 0.065, 0.005, paint)
    }
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const x = side * (place === 0 ? 5.6 : 4.96),
        z = -7 - k * 6.6
      box(x, 0.009, z, 0.44, 0.015, 1.22, steel)
      for (let i = 0; i < 19; i++) box(x, 0.018, z - 0.565 + i * 0.063, 0.397, 0.008, 0.024, 0x141514)
    }
  }
  for (const [color, pieces] of finishes) {
    const mat = new T.MeshStandardMaterial({
      color,
      roughness: 0.68,
      metalness: color === steel ? 0.64 : 0.18,
    })
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.aggregate = { value: aggregate }
      shader.vertexShader =
        'varying vec3 propPos;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npropPos=position;')
      shader.fragmentShader =
        'varying vec3 propPos;uniform sampler2D aggregate;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        float rust=texture2D(aggregate,propPos.xy*1.7+propPos.z*vec2(.47,1.47)).r;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.043,.023,.011),.56*smoothstep(.26,.45,rust)+.42*exp(-propPos.y*6.));
      `,
        )
    }
    const mesh = new T.Mesh(mergeGeometries(pieces), mat)
    mesh.receiveShadow = mesh.castShadow = true
    group.add(mesh)
    pieces.forEach((p) => p.dispose())
  }
  return group
}
