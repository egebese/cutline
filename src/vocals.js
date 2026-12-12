export const cues = []
function line(start, end, words, style = 'base', punch = [], tone = 'ice') {
  cues.push({ start, end, words, style, punch, tone })
}

line(4.68, 5.79, 'Ooh, ooh, ooh', 'air')
line(5.81, 8.8, 'Midnight|midnight', 'echo', [6.99])
line(9.12, 12.92, 'We come alive at|midnight', 'sky', [10.8])
line(13.13, 17.64, 'Ooh, ooh, ooh', 'air')
line(19.24, 21.25, 'Red lights|on your skin', 'right', [20.02], 'fire')
line(21.47, 23.21, 'Let the night|begin', 'left', [22.52], 'fire')
line(23.26, 25.51, "Take me somewhere|I've never been", 'base', [24.34])
line(25.52, 28.61, 'Never been|never been', 'echo', [26.61])
function chorus(t, tone) {
  const add = (a, b, words, style, beats = []) =>
    line(
      t + a,
      t + b,
      words,
      style,
      beats.map((i) => t + i),
      tone,
    )
  add(0.18, 2.12, 'All night|all night', 'double', [1.29])
  add(2.39, 4.4, 'We could lose ourselves|tonight', 'base', [3.69])
  add(4.62, 6.63, 'So high|so high', 'high', [5.76])
  add(6.91, 8.94, 'I can almost touch the|sky', 'sky', [8.12])
  add(9.11, 11.21, 'One more|one more', 'double', [10.23])
  add(11.4, 13.45, 'Leave your heart|out on the floor', 'base', [12.19])
  add(13.64, 15.2, "Don't stop|don't stop", 'double', [14.61])
  add(15.37, 17.91, "'Til we can't feel|anymore", 'base', [16.97])
}
chorus(29.46, 'ice')
function drop(t, tone) {
  const add = (a, b, w, s, d) => line(t + a, t + b, w, s, d ? [t + d] : [], tone)
  add(0, 2.02, 'Oh-oh-oh|oh-oh-oh', 'vocal', 1.1)
  add(2.06, 4.43, "'Til we can't feel|anymore", 'base', 3.52)
  add(4.47, 6.34, 'Oh-oh-oh|oh-oh-oh', 'vocal', 5.56)
  add(6.41, 8.91, "'Til we can't feel|anymore", 'base', 7.92)
  add(8.97, 11.64, 'Oh-oh-oh|oh-oh-oh', 'vocal', 10.05)
  add(12.48, 13.97, 'Give me|more', 'impact', 12.92)
  add(14.7, 16.76, 'Give me|more', 'impact', 15.17)
  add(16.8, 18.12, 'Give me more|give me more', 'quick', 17.51)
}
drop(47.41, 'ice')
line(65.67, 67.73, 'Black truck|pull up, outside', 'rap', [66.38, 67.05], 'fire')
line(67.87, 69.92, 'Two shots|three more, lost time', 'rap', [68.55, 69.13], 'fire')
line(70.03, 71.79, 'Wrist cold|her body on fire', 'rap', [70.66, 71.25], 'fire')
line(71.85, 74.24, 'She said take me|higher, higher', 'rap', [73.03, 73.66], 'fire')
line(74.29, 76.31, 'Closer|closer', 'double', [75.34], 'fire')
line(76.41, 78.42, 'Pull me a little|closer', 'base', [77.58], 'fire')
line(78.52, 80.65, "Don't let the night|be over", 'base', [79.89], 'fire')
line(80.68, 83.15, 'Over|over|over', 'repeat', [81.31, 81.94], 'fire')
chorus(83.28, 'sun')
drop(101.22, 'sun')
cues.at(-1).end = 119.49
