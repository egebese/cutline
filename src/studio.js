import { vehicleLights, carFX } from './vehicle'
// The studio shares geometry and texture maps with the live scene. Cloning the
// skeleton keeps a seek into a turntable independent of the preceding pose.
import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'

export function makeStudio(renderer, actors, environment, ctx, shade, noise) {
  const set = new T.Scene(),
    lens = new T.PerspectiveCamera(28, 16 / 9, 0.05, 40)
  const sweep = new T.Group()
  set.add(sweep, new T.HemisphereLight(0xffede3, 0x957982, 1.35))
  set.environment = environment
  for (const [color, x, y, z, power] of [
    [0xffeee0, -4, 6, 5, 2.3],
    [0xc0e2ff, 5, 3, -4, 4.1],
    [0xff6439, -4, 1, -3, 3],
  ]) {
    const light = new T.DirectionalLight(color, power)
    light.position.set(x, y, z)
    set.add(light)
  }
  const floor = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map: shade, transparent: true, opacity: 0.91 }),
  )
  floor.rotation.x = -Math.PI / 2
  set.add(floor)
  const bg = document.createElement('canvas')
  bg.width = 1280
  bg.height = 720
  const c = bg.getContext('2d')
  const grad = c.createRadialGradient(842, 338, 14, 842, 338, 850)
  grad.addColorStop(0, '#786357')
  grad.addColorStop(0.53, '#292526')
  grad.addColorStop(1, '#0e0e12')
  c.fillStyle = grad
  c.fillRect(0, 0, 1280, 720)
  c.fillStyle = '#ffffff09'
  for (let i = 0; i < 1280; i += 64) c.fillRect(i, 0, 1, 720)
  for (let i = 0; i < 720; i += 64) c.fillRect(0, i, 1280, 1)
  set.background = new T.CanvasTexture(bg)
  set.background.colorSpace = T.SRGBColorSpace
  const wire = new T.MeshStandardMaterial({ color: 0xb5c5a2, roughness: 0.85 })
  wire.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    float line = smoothstep(.75,1.,sin(gl_FragCoord.y*.88));
    outgoingLight = mix(outgoingLight,vec3(.026,.042,.03),line*.55);
    outgoingLight += vec3(.19,.5,.1)*pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
    #include <opaque_fragment>
    `,
    )
  }
  const models = actors.map((a, i) => {
    const asset = clone(a.root.children[0])
    asset.traverse((m) => {
      if (!m.isMesh) return
      m.layers.enable(3)
      m.material = m.material.clone()
      if (i === 2)
        m.material.onBeforeCompile = (shader) =>
          vehicleLights(shader, { headPower: { value: 1 }, tailPower: { value: 0.8 } })
      m.material.roughness = i === 2 ? 0.43 : 0.82
      m.material.metalness = i === 2 ? 0.54 : 0.05
      m.material.envMapIntensity = i === 2 ? 1.1 : 0.42
    })
    sweep.add(asset)
    return asset
  })
  const fxRoot = new T.Group()
  sweep.add(fxRoot)
  const exhaust = carFX(fxRoot, noise)
  const studio = (i, u, mode, idle = 0) => {
    const car = i === 2,
      detail = mode === 'detail'
    fxRoot.visible = car && (mode === 'detail' || mode === 'model')
    if (fxRoot.visible)
      exhaust(
        { place: 0, seconds: 3.35, cast: [null, null, { drive: 0, burnout: 0, exhaust: 38 }] },
        u * 3.35,
        { travel: 0 },
        1,
        { tailPower: 0.8, headPower: 1, night: 0, haze: 0, flash: 0, wet: 0, snow: 0 },
        idle,
      )
    models.forEach((m, n) => (m.visible = i === n))
    sweep.rotation.y = car ? -0.98 - u * 1.73 : (i ? 1 : -1) * (0.94 - u * 1.6)
    const target = car ? (detail ? 0.63 : 0.73) : detail ? (i ? 1.38 : 1.46) : 0.91
    const d = (car ? (detail ? 4.3 : 9.75) : detail ? 1.97 : 4.65) * (1 - 0.09 * u)
    lens.setViewOffset(1280, 720, car ? -150 : -213, 0, 1280, 720)
    lens.position.set(0, target + d * (car ? 0.125 : 0.022), d)
    lens.lookAt(0, target, 0)
    floor.visible = mode !== 'wire'
    floor.scale.set(car ? 6.1 : 2.2, car ? 4.4 : 1.45, 1)
    // Only override mesh materials, preserving the studio background.
    set.overrideMaterial = mode === 'wire' ? wire : null
    renderer.setRenderTarget(null)
    renderer.render(set, lens)
    ctx.drawImage(renderer.domElement, 0, 0)
  }
  studio.view = [set, lens]
  return studio
}
