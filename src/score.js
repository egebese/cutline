// Low Beams. Transients measured from the master (in seconds), not an RAF counter.
export const duration = 54
export const chapters = [
  ['Overture', 0],
  ['The assets', 3.39],
  ['Render passes', 13.45],
  ['Final cut', 23.53],
]
export const models = [3.39, 6.74, 10.1, 13.45]
export const passes = [
  [13.45, 'Source plate', 'Palm Boulevard', 0, 'photo'],
  [14.3, 'Depth', 'Near to far', 0, 'depth'],
  [15.13, 'Normals', 'Surface orientation', 0, 'normal'],
  [15.96, 'Materials', 'Surface masks', 0, 'mask'],
  [16.8, 'Layers', 'Background', 2, 'layer2'],
  [17.22, 'Layers', 'Midground', 2, 'layer1'],
  [17.64, 'Layers', 'Foreground', 2, 'layer0'],
  [18.49, 'Lightmap', 'Baked indirect light', 2, 'gi'],
  [19.32, 'Relight', 'Neon Diner', 2, 'photo'],
  [20.16, 'Reflections', 'Planar water', 7],
  [21, 'Snow', 'Particle field', 6],
  [21.84, 'Fog', 'Volumetric light', 3],
  [22.68, 'Storm', 'Rain + lightning', 4],
]
// Source shot, edit in, edit out. Sub-cuts are camera punches within a shot.
export const cuts = [
  [0, 23.53],
  [1, 26.03],
  [2, 28.97],
  [3, 32.33],
  [4, 35.68],
  [5, 38.2],
  [6, 41.56],
  [7, 44.13],
  [8, 46.98],
  [9, 49.12],
]
export const edit = cuts.map(([index, start], n) => ({ index, start, end: cuts[n + 1]?.[1] ?? duration }))
export const chapterAt = (t) => chapters.findLastIndex((c) => c[1] <= t)
export const shotAt = (t) => edit.findLast((c) => c.start <= t)
