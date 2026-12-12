import * as T from 'three'
// A deep branching discharge is painted once per strike in the sky plate's UVs.
// Keep hairline filaments sharp while allowing the cloud bank to diffuse the light.
export function lightning() {
  const canvas = document.createElement('canvas')
  canvas.width = 3072
  canvas.height = 1728
  const ctx = canvas.getContext('2d')
  const map = new T.CanvasTexture(canvas)
  let last = -1
  function draw(id, place) {
    const key = id * 3 + place
    if (last === key) return
    last = key
    let seed = 39061 + key * 83621
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const x =
      canvas.width *
      [
        [0.55, 0.405, 0.63],
        [0.585, 0.395, 0.48],
        [0.55, 0.475, 0.63],
      ][place][id % 3]
    ctx.fillStyle = 'black'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    const paths = []
    const line = (x0, y0, x1, y1, depth, width) => {
      const points = [[x0, y0]]
      function divide(ax, ay, bx, by) {
        const dx = bx - ax,
          dy = by - ay,
          len = Math.hypot(dx, dy)
        if (len < 5) {
          points.push([bx, by])
          return
        }
        const r = (random() - 0.5) * (len > 160 ? 0.39 : 0.43)
        const mx = (ax + bx) * 0.5 - dy * r,
          my = (ay + by) * 0.5 + dx * r
        divide(ax, ay, mx, my)
        divide(mx, my, bx, by)
      }
      divide(x0, y0, x1, y1)
      const path = new Path2D()
      path.moveTo(x0, y0)
      for (const p of points) path.lineTo(...p)
      paths.push({ path, width, depth })
      if (depth === 2) return
      const branches = depth ? 3 : 13
      for (let i = 0; i < branches; i++) {
        const [px, py] = points[Math.floor((0.09 + 0.72 * random()) * points.length)]
        const len = (depth ? 72 : 352) * (0.24 + 0.76 * random())
        const dir = (random() - 0.5) * 2.68
        line(
          px,
          py,
          px + len * Math.sin(dir),
          py + len * Math.cos(dir),
          depth + 1,
          width * (0.33 + random() * 0.32),
        )
      }
    }
    line(x + (id % 2 ? -1 : 1) * 200, -18, x, 1020, 0, 2.15)
    ctx.lineJoin = ctx.lineCap = 'round'
    for (const { path, width, depth } of paths) {
      ctx.strokeStyle = 'white'
      for (const [scale, alpha] of [
        [2.2, 0.083],
        [1, 1],
      ]) {
        ctx.globalAlpha = alpha * [1, 0.3, 0.105][depth]
        ctx.lineWidth = width * scale
        ctx.stroke(path)
      }
    }
    ctx.globalAlpha = 1
    // Add softly scattered light at two radii without blurring the filament.
    const halo = document.createElement('canvas')
    halo.width = canvas.width / 4
    halo.height = canvas.height / 4
    const h = halo.getContext('2d')
    h.drawImage(canvas, 0, 0, halo.width, halo.height)
    ctx.globalCompositeOperation = 'lighter'
    for (const [radius, alpha] of [
      [1.7, 0.69],
      [9, 0.53],
    ]) {
      h.filter = 'blur(' + radius + 'px)'
      h.globalCompositeOperation = 'copy'
      h.drawImage(canvas, 0, 0, halo.width, halo.height)
      ctx.globalAlpha = alpha
      ctx.drawImage(halo, 0, 0, canvas.width, canvas.height)
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    map.needsUpdate = true
  }
  return { map, draw }
}
