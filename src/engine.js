import { makeStudio } from './studio'
import { lightning } from './lightning'
import { stormAt } from './storm'
import { driveAt } from './drive'
import { vehicleLights, carFX } from './vehicle'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import vertexShader from './landscape.vert?raw'
import fragmentShader from './landscape.frag?raw'
import water from './water.glsl?raw'
import film from './film.glsl?raw'
import weather from './weather.frag?raw'
import lens from './lens.glsl?raw'
import finish from './finish.frag?raw'
import { rigHuman } from './rig'
import { posedCast, poses } from './poses'
import { portrait } from './portrait'
import { streetFurniture } from './streets'
import { precipitation, tyreSpray } from './precipitation'
import atmosphere from './atmosphere.frag?raw'
import { coat, noiseMap } from './materials'
import { clamp } from './story'

const radians = T.MathUtils.degToRad
const loader = new GLTFLoader()
const textures = new T.TextureLoader()
const uniforms = (values) =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value }]))
const horizon = [0.453, 0.46, 0.48]
const palettes = [
  [0xffe5cb, 0xa1776a, 0xffb665, 0xffdeb7],
  [0xabcaff, 0xbab0ae, 0xffc37b, 0xbfd9ff],
  [0x9caaca, 0x886676, 0xff6784, 0xbdf2fa],
]

async function loadSet(i, shared) {
  const [photo, depthMap, surface, ids, middle, front, giField] = await Promise.all(
    ['photo.webp', 'depth.webp', 'normal.webp', 'mask.webp', 'layer0.webp', 'layer1.webp', 'gi.png'].map(
      (name) => textures.loadAsync('./media/' + i + '-' + name),
    ),
  )
  const root = new T.Mesh(
    new T.PlaneGeometry(2, 2, 256, 144),
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      side: T.DoubleSide,
      uniforms: {
        ...shared,
        ...uniforms({ original: photo, depthMap, surface, ids, middle, front, horizon: horizon[i] }),
      },
    }),
  )
  root.frustumCulled = false
  root.renderOrder = -7
  root.add(streetFurniture(i, shared.asphalt.value))
  // Same projection as the plate. Coarser lines make the planes legible in the breakdown.
  const grid = new T.Mesh(
    new T.PlaneGeometry(2, 2, 40, 22),
    new T.ShaderMaterial({
      vertexShader,
      uniforms: { ...root.material.uniforms, visibility: { value: 0 } },
      fragmentShader: 'uniform float visibility;void main(){gl_FragColor=vec4(.55,1.,.18,visibility);}',
      transparent: true,
      wireframe: true,
      depthWrite: false,
      depthTest: false,
    }),
  )
  grid.frustumCulled = false
  root.add(grid)
  const environment = photo.clone()
  environment.colorSpace = T.SRGBColorSpace
  environment.mapping = T.EquirectangularReflectionMapping
  environment.needsUpdate = true
  return { root, environment, giField, grid }
}

function shadowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d'),
    gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64)
  gradient.addColorStop(0, '#000f')
  gradient.addColorStop(0.58, '#000d')
  gradient.addColorStop(1, '#0000')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(canvas)
}

async function loadActor(i, shade, shared) {
  const asset = (await loader.loadAsync('./media/' + i + '.glb')).scene
  const root = new T.Group(),
    car = i === 2
  const size = car ? 4.45 : i === 0 ? 1.84 : 1.74
  const motion = uniforms({ roll: 0, spin: 0 })
  const rig = car ? null : rigHuman(asset.children[0], i)
  const skin = car ? null : await textures.loadAsync('./media/' + i + '-portrait.webp')
  if (skin) {
    skin.colorSpace = T.SRGBColorSpace
    skin.anisotropy = 8
  }
  asset.traverse((m) => {
    if (!m.isMesh) return
    m.castShadow = !car
    m.material.envMapIntensity = car ? 1.5 : 0.55
    m.material.roughness = car ? 0.65 : 0.98
    m.material.metalness = car ? 0.72 : 0.12
    if (car) {
      // Spin the rims inside the fixed tyre silhouette of the single Tripo mesh.
      m.material.onBeforeCompile = (shader) => {
        coat(shader, shared, car)
        vehicleLights(shader, shared)
        shader.uniforms.roll = motion.roll
        shader.uniforms.spin = motion.spin
        shader.vertexShader =
          'uniform float roll,spin;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
     vec3 transformed=vec3(position);
     vec2 hub=vec2(position.x<0.?-.311:.273,-.074);
     vec2 radius=position.xy-hub;
     if(abs(position.z)>.16 && length(radius)<.062){
      float angle=roll+(position.x>0.?spin:0.);
      transformed.xy=hub+mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*radius;
     }
    `,
          )
      }
    } else {
      m.material.onBeforeCompile = (shader) => {
        coat(shader, shared, car)
        portrait(shader, skin, i)
      }
      m.material.customProgramCacheKey = () => 'portrait-' + i
      m.material.normalScale.set(0.62, 0.62)
      m.material.map.anisotropy = 8
    }
  })
  // Tripo aligns the reference view with the X axis. Normalize to a +Z forward axis.
  asset.rotation.y += car ? Math.PI / 2 + 0.721 : -Math.PI / 2
  asset.scale.setScalar(size)
  const bounds = car
    ? new T.Box3().setFromObject(asset)
    : new T.Box3(new T.Vector3(0, -size / 2, 0), new T.Vector3(0, size / 2, 0))
  const center = bounds.getCenter(new T.Vector3())
  asset.position.set(-center.x, -bounds.min.y, -center.z)
  const contact = new T.Mesh(
    new T.PlaneGeometry(0.95, 0.63),
    new T.MeshBasicMaterial({ map: shade, transparent: true, opacity: 0.88, depthWrite: false }),
  )
  contact.rotation.x = -Math.PI / 2
  contact.position.y = 0.012
  root.add(asset)
  if (!car) {
    for (let j = 0; j < 2; j++) {
      const sole = new T.Mesh(new T.PlaneGeometry(0.31, 0.52), contact.material.clone())
      sole.position.set((j ? -1 : 1) * (i ? 0.094 : 0.086) * size, 0, 0.001)
      contact.add(sole)
    }
    contact.material.opacity = 0.38
    root.add(contact)
  }
  return { root, motion, contact, rig }
}

export async function createEngine(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'high-performance' })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera((2 * Math.atan(0.43) * 180) / Math.PI, 16 / 9, 0.1, 100)
  const asphalt = await textures.loadAsync('./media/aggregate.webp')
  asphalt.wrapS = asphalt.wrapT = T.RepeatWrapping
  asphalt.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const sky = lightning()
  const shared = uniforms({
    relief: 0,
    boltMap: sky.map,
    bolt: 0,
    tailPower: 0,
    headPower: 0,
    hasCar: 0,
    skid: 0,
    skidWeight: 0,
    snow: 0,
    night: 0,
    flash: 0,
    wet: 0,
    giField: null,
    asphalt,
    waterLevel: 0,
    reflecting: 0,
    place: 0,
    storm: 0,
    tyrePath: new T.Vector4(),
    tyreDistance: 0,
    focus: 0,
    uTime: 0,
  })
  const mirror = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType })
  const fogRT = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const lower = camera.clone()
  const drops = precipitation(shared)
  scene.add(drops)
  const rt = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
    samples: 2,
  })
  // Linear scene colour plus signed blur radius. Half floats retain both
  // HDR highlights and negative (foreground) circles of confusion.
  const lit = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const filtered = lit.clone()
  const fx = {
    ...shared,
    ...uniforms({
      showDepth: 0,
      aperture: 0,
      grade: new T.Vector4(),
      detail: new T.Vector3(),
      frame: rt.texture,
      distances: rt.depthTexture,
      grain: 0,
      centerX: 0.5,
      eye: camera.position,
      mirrorMap: mirror.texture,
      volume: fogRT.texture,
      turbulence: noiseMap(),
      mistTint: new T.Vector3(),
      exposure: 1,
      haze: 0,
      flood: 0,

      lineY: 0.45,
      fov: 0.86,
      uSize: new T.Vector2(),
    }),
  }
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new T.PlaneGeometry(2, 2)
  const vertex = 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const pass = (fragmentShader, uniforms = fx) => {
    const stage = new T.Scene()
    stage.add(
      new T.Mesh(
        quad,
        new T.ShaderMaterial({
          vertexShader: vertex,
          fragmentShader,
          uniforms,
          depthWrite: false,
          depthTest: false,
        }),
      ),
    )
    return stage
  }
  const common = 'uniform float uTime; uniform vec2 uSize;\n' + lens
  const fogPass = pass(atmosphere)
  const composite = pass(common + water + weather)
  const prefilter = pass(
    common +
      `
    uniform sampler2D source;
    uniform float focus,aperture;
    varying vec2 st;
    void main(){
      vec4 center=texture2D(source,st);
      float coverage=nearCoverage(source,st,center.a,focus,aperture);
      gl_FragColor=vec4(gatherLens(source,st,center,.36,.42,12),coverage);
    }`,
    { uSize: fx.uSize, focus: fx.focus, aperture: fx.aperture, source: { value: lit.texture } },
  )
  const image = { value: filtered.texture }
  const screen = pass(common + water + film + finish, { ...fx, image })
  // Read one linearized distance, not the whole depth buffer, for click focus.
  const meter = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const sampleUV = new T.Vector2()
  const probe = new T.Mesh(
    quad,
    new T.ShaderMaterial({
      uniforms: { distances: fx.distances, sampleUV: { value: sampleUV } },
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D distances; uniform vec2 sampleUV;
      void main(){
        float z=10./(100.-99.9*texture2D(distances,sampleUV).r);
        gl_FragColor=vec4(mod(z,25.5)/25.5,floor(z/25.5)/255.,0.,1.);
      }`,
    }),
  )
  function measure(x, y) {
    sampleUV.set(x, 1 - y)
    renderer.setRenderTarget(meter)
    renderer.render(probe, flat)
    const px = new Uint8Array(4)
    renderer.readRenderTargetPixels(meter, 0, 0, 1, 1, px)
    renderer.setRenderTarget(null)
    return Math.min(80, Math.max(0.1, (px[0] + 255 * px[1]) / 10))
  }
  const dome = new T.HemisphereLight(),
    sun = new T.DirectionalLight(),
    fill = new T.DirectionalLight()
  sun.position.set(-5, 4, -9)
  sun.target.position.set(0, 0, -5)
  fill.position.set(4, 4, 2)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 0.1, far: 25 })
  sun.shadow.normalBias = 0.016
  sun.shadow.bias = -0.0003
  const ground = new T.Mesh(
    new T.PlaneGeometry(70, 70),
    new T.ShadowMaterial({ opacity: 0.43, depthWrite: false }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = 0.004
  scene.add(dome, sun, sun.target, fill, ground)
  ground.receiveShadow = true
  const shade = shadowTexture()
  const [sets, actors] = await Promise.all([
    Promise.all([0, 1, 2].map((i) => loadSet(i, shared))),
    Promise.all([0, 1, 2].map((i) => loadActor(i, shade, shared))),
  ])
  // Layer 3 contains only the opaque silhouettes, without the contact planes,
  // spray or additive light cards. Reuse the posed skeletons and current lens.
  for (const { root } of actors)
    root.children[0].traverse((m) => {
      if (m.isMesh) m.layers.enable(3)
    })
  const matte = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })
  function erase(c, zoom = 1, studioView = false) {
    const [world, lens] = studioView ? studio.view : [scene, camera]
    const bg = world.background,
      old = world.overrideMaterial,
      layers = lens.layers.mask
    world.background = null
    world.overrideMaterial = matte
    lens.layers.set(3)
    renderer.setRenderTarget(null)
    renderer.render(world, lens)
    c.save()
    c.globalCompositeOperation = 'destination-out'
    c.drawImage(renderer.domElement, 640 * (1 - zoom), 360 * (1 - zoom), 1280 * zoom, 720 * zoom)
    c.restore()
    world.background = bg
    world.overrideMaterial = old
    lens.layers.mask = layers
  }
  const updateFX = carFX(actors[2].root, fx.turbulence.value)
  const spray = tyreSpray()
  actors[2].root.add(spray)
  scene.add(...actors.map((a) => a.root), ...sets.map((s) => s.root))
  function size(w) {
    canvas.width = w
    canvas.height = (w * 9) / 16
    renderer.setSize(w, canvas.height, false)
    rt.setSize(w, canvas.height)
    lit.setSize(w, canvas.height)
    filtered.setSize(w, canvas.height)
    mirror.setSize(w / 2, canvas.height / 2)
    fogRT.setSize(w / 2, canvas.height / 2)
    fx.uSize.value.set(w, canvas.height)
  }
  size(1280)
  function render(s, t, depthPreview = false, idle = 0) {
    const phase = clamp(t / s.seconds, 0, 1),
      ease = phase * phase * (3 - 2 * phase)
    const amount = s.amount / 100,
      night = s.night / 100,
      i = s.place,
      w = s.weather
    const relief = s.depth / 100
    const progress = ((ease - 0.5) * s.speed) / 50
    const move = s.move
    const sweep =
      (move === 4 ? 1.2 : move === 2 ? 0.88 : move === 3 ? -0.88 : 0) * progress * (0.38 + 1.39 * relief)
    // Reserve enough overscan to keep a panned lens inside the source plate.
    const horizontal = clamp(s.pan * 0.02 + sweep * (move === 4 ? 0.34 : 0.11), -0.55, 0.55)
    // Dolly the camera through the reconstructed scene. Keep close-ups within the plate.
    const approach = move === 0 ? ease : move === 1 ? 1 - ease : 0
    const cast = posedCast(s)
    const nearest = Math.min(...cast.filter((a) => a.show).map((a) => a.d), 7)
    const dolly = Math.min(nearest * 0.22, relief * relief * 0.51 + approach * s.speed * 0.012 * relief)
    const zoom =
      Math.max(
        (s.zoom / 100) * (1 - dolly * 0.113),
        1 + Math.abs(s.tilt) * 0.02 + 0.015,
        1.015 / (1 - Math.abs(horizontal) + 0.01 * Math.abs(sweep)),
        1.015 / (1 - Math.abs(horizontal - 0.4 * sweep)),
      ) +
      approach * s.speed * 0.003 * (1 - relief * 0.77)
    camera.position.set(sweep, 1.3, -dolly - (move === 4 ? 0.12 * Math.abs(progress) : 0))
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    const line = 0.5 + (horizon[i] - 0.5) * zoom + s.tilt * 0.01
    camera.projectionMatrix.elements[8] = -horizontal * zoom
    camera.projectionMatrix.elements[9] = 1 - 2 * line
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    const discharge = stormAt(t)
    const flash = w === 5 ? discharge.light * amount : 0
    const bolt = w === 5 ? discharge.bolt * amount : 0
    if (bolt > 0.001) sky.draw(discharge.id, i)
    const vehicle = s.cast[2]
    const motionState = driveAt(vehicle, s.seconds, t)
    const tailPower = vehicle.show
      ? (vehicle.lamps / 80) *
        (0.7 + 0.14 * night + (i === 2 ? 0.11 : 0) + (vehicle.drive ? 0.21 : 0) + motionState.brake * 1.28)
      : 0
    const params = {
      place: i,
      storm: amount * [0, 0.84, 0.91, 0.35, 0.64, 1][w],
      centerX: 0.5 + horizontal * zoom * 0.5,
      waterLevel: w === 4 ? [0.135, 0.028, 0.09][i] * amount * amount : 0.001,
      snow: w === 2 ? amount : 0,
      wet: w === 1 || w === 5 ? amount : 0,
      night,
      flash,
      bolt,
      tailPower,
      headPower: vehicle.show ? vehicle.headlights / 80 : 0,
      hasCar: vehicle.show ? 1 : 0,
      skidWeight: vehicle.burnout / 100,
      skid: 0,
      uTime: t,
      lineY: line,
      fov: 0.86 / zoom,
      relief,
      showDepth: depthPreview ? 1 : 0,
      aperture: s.aperture / 100,
      focus: s.focus,
      grain: s.grain / 100,
      exposure: 2 ** ((s.exposure - 50) / 52) * (w === 0 ? 0.64 + amount * 0.46 : 1),
      haze: amount * [0, 0.31, 0.42, 1, 0.21, 0.4][w],
      flood: w === 4 ? amount : 0,
    }
    for (const [k, v] of Object.entries(params)) fx[k].value = v
    fx.grade.value.set((s.contrast - 50) / 50, (s.saturation - 50) / 50, (s.warmth - 50) / 50, s.air / 100)
    fx.detail.value.set((s.shadows - 50) / 50, (s.highlights - 50) / 50, s.clarity / 100)
    sets.forEach((set, n) => {
      set.root.visible = n === i
      set.grid.visible = !!s.grid
      set.grid.material.uniforms.visibility.value = s.grid || 0
    })
    scene.environment = sets[i].environment
    shared.giField.value = sets[i].giField
    const hazeColors = [
      [0.48, 0.395, 0.33],
      [0.242, 0.284, 0.37],
      [0.033, 0.046, 0.071],
    ]
    fx.mistTint.value.set(...hazeColors[i]).lerp(new T.Vector3(0.044, 0.074, 0.144), night)
    if (i === 0) fx.mistTint.value.lerp(new T.Vector3(0.31, 0.37, 0.46), params.storm * 0.72 * (1 - night))
    const colors = palettes[i]
    dome.color.set(colors[0])
    dome.groundColor.set(colors[1])
    sun.color.set(colors[2])
    fill.color.set(colors[3])
    dome.intensity = (i === 2 ? 1.05 : 1.47) * (1 - night * 0.53) + flash
    sun.intensity = (i === 0 ? 4.4 : 3.1) * (1 - night * 0.8) * (w === 0 ? 0.22 + amount : 1) + flash * 4
    fill.intensity = (i === 0 ? 1.05 : 1.7) * (1 - night * 0.5)
    if (night > 0) {
      dome.color.lerp(new T.Color(0x668aff), night)
      fill.color.lerp(new T.Color(0x94acff), night)
    }
    sun.intensity *= 1 - params.storm * 0.59
    if (i === 2) {
      sun.position.set(6, 4, -10)
      fill.position.set(-4, 4, 1)
      fill.intensity = 1.04
      dome.intensity = 1.29
    } else {
      sun.position.set(-5, 4, -9)
      fill.position.set(4, 4, 2)
    }
    ground.material.opacity = 0.43 - 0.24 * params.snow - 0.13 * params.wet
    shared.tyreDistance.value = 0
    actors.forEach(({ root, motion, rig }, n) => {
      const a = cast[n]
      root.visible = a.show
      if (!a.show) return
      const travel = n === 2 ? motionState.travel : 0
      const forward = Math.cos(radians(a.a)) < 0 ? 1 : -1
      root.position.set(
        a.x + travel * forward * Math.sin(radians(a.a)),
        0,
        -a.d + travel * forward * Math.cos(radians(a.a)),
      )
      if (n !== 2) rig.animate(t, poses[s.pose]?.people?.[n])
      if (n === 2) {
        updateFX(s, t, motionState, forward, params, idle)
        motion.spin.value = forward * motionState.extraTurns
        if (a.drive > 0 && a.burnout)
          shared.skid.value =
            forward * driveAt(a, s.seconds, Math.min(t, 1.78 * Math.min(1, s.seconds / 3))).travel
        shared.tyrePath.value.set(a.x, -a.d, Math.sin(radians(a.a)), Math.cos(radians(a.a)))
        shared.tyreDistance.value = forward * travel
      }
      motion.roll.value = (forward * travel) / 0.334
      root.rotation.y = radians(a.a)
    })
    if (!s.focus) {
      // Track the nearest visible person, otherwise focus on the vehicle.
      const people = actors
        .slice(0, 2)
        .filter((a) => a.root.visible)
        .map((a) => -a.root.position.z)
      const target = people.length ? Math.min(...people) : vehicle.show ? -actors[2].root.position.z : 18
      shared.focus.value = Math.max(
        0.65,
        target + camera.position.z - (people.length ? 0.063 : vehicle.show ? 0.8 : 0),
      )
    }
    spray.visible = false
    drops.visible = false
    if (params.wet > 0 || params.flood > 0) {
      lower.copy(camera)
      lower.position.y = 2 * params.waterLevel - camera.position.y
      shared.reflecting.value = 1
      ground.visible = false
      actors.forEach((a) => (a.contact.visible = false))
      renderer.setRenderTarget(mirror)
      renderer.render(scene, lower)
      shared.reflecting.value = 0
      ground.visible = true
      actors.forEach((a) => (a.contact.visible = true))
    }
    const speed = motionState.speed + motionState.slip * 2.6
    spray.visible = speed > 0.1 && params.wet > 0
    spray.material.uniforms.time.value = t
    spray.material.uniforms.strength.value = params.wet * Math.min(1, speed / 2.3)
    spray.material.uniforms.pixels.value = canvas.height
    drops.visible = params.wet + params.snow > 0
    drops.geometry.instanceCount = Math.floor((params.snow ? 11500 : 36000) * (params.wet + params.snow))
    renderer.setRenderTarget(rt)
    renderer.render(scene, camera)
    if (!depthPreview && params.haze > 0) {
      renderer.setRenderTarget(fogRT)
      renderer.render(fogPass, flat)
    }
    if (!depthPreview) {
      renderer.setRenderTarget(lit)
      renderer.render(composite, flat)
      if (s.aperture > 0) {
        renderer.setRenderTarget(filtered)
        renderer.render(prefilter, flat)
      }
      image.value = s.aperture > 0 ? filtered.texture : lit.texture
    }
    renderer.setRenderTarget(null)
    renderer.render(screen, flat)
    ctx.drawImage(renderer.domElement, 0, 0)
  }
  const studio = makeStudio(renderer, actors, sets[0].environment, ctx, shade, fx.turbulence.value)
  return { size, render, measure, studio, erase }
}
