import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
await mkdir('raw', { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
const page = await b.newPage()
await page.goto('http://127.0.0.1:5173/')
for (let i = 0; i < 2; i++) {
  const result = await page.evaluate(async (i) => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
    const actor = (await new GLTFLoader().loadAsync('/media/' + i + '.glb')).scene
    actor.children[0].rotation.set(0, 0, 0)
    const scene = new T.Scene()
    scene.add(actor)
    const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    scene.background = new T.Color(0x909090)
    const m = actor.children[0]
    m.material = new T.MeshBasicMaterial({ map: m.material.map })
    scene.updateMatrixWorld(true)
    const shots = []
    for (const [type, w, h, density, cy, cam] of [['face', 1024, 1024, 5120, 0.407, [10, 0.407, 0]]]) {
      renderer.setSize(w, h)
      const c = new T.OrthographicCamera(
        -w / (2 * density),
        w / (2 * density),
        h / (2 * density),
        -h / (2 * density),
        0.1,
        30,
      )
      c.position.set(...cam)
      c.lookAt(0, cy, 0)
      renderer.render(scene, c)
      shots.push([type + i, renderer.domElement.toDataURL().split(',')[1]])
    }
    return shots
  }, i)
  for (const [name, img] of result) await writeFile('raw/' + name + '.png', Buffer.from(img, 'base64'))
}
await b.close()
