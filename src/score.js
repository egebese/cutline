// Timings are measured against the audio master, including its pickup before bar one.
export const duration = 119.76
export const beat = 60 / 107
export const models = [4.79, 9.27, 13.76, 18.25]
export const maps = [18.25, 29.46, 38.43, 47.4]
export const chapters = [
  ['Overture', 0],
  ['The assets', models[0]],
  ['Reconstruction', maps[0]],
  ['Final cut', maps[3]],
]
export const cuts = [
  [0, 47.4],
  [1, 51.89],
  [2, 54.13],
  [3, 58.61],
  [4, 61.98],
  [5, 65.34],
  [6, 69.83],
  [7, 74.31],
  [8, 78.79],
  [9, 83.28],
  [10, 87.76],
  [11, 92.25],
  [12, 96.73],
  [13, 101.21],
  [14, 105.7],
  [15, 110.18],
  [16, 114.02],
  [17, 117.91],
]
export const edit = cuts.map(([index, start], n) => ({ index, start, end: cuts[n + 1]?.[1] ?? duration }))
export const chapterAt = (t) => chapters.findLastIndex((c) => c[1] <= t)
export const shotAt = (t) => edit.findLast((c) => c.start <= t)
export const mapAt = (t) => maps.findLastIndex((s) => t >= s)
