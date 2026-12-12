import '@fontsource-variable/inter'
import '@fontsource/barlow-condensed/latin-800-italic.css'
async function capture() {
  const { createReel } = await import('./reel')
  const { edit } = await import('./score')
  const { foley } = await import('./foley')
  const canvas = document.createElement('canvas')
  document.body.append(canvas)
  const reel = await createReel(canvas, Number(new URLSearchParams(location.search).get('width')) || 1280)
  window.frameAt = (t) => {
    reel.draw(t)
    return canvas.toDataURL('image/jpeg', 0.96).split(',')[1]
  }
  window.getFoley = () => {
    return edit.map(({ index, start }) => {
      const buffer = foley(reel.shots[index])
      const stereo = new Int16Array(buffer.length * 2)
      for (let ch = 0; ch < 2; ch++) {
        const samples = buffer.getChannelData(ch)
        for (let i = 0; i < samples.length; i++)
          stereo[i * 2 + ch] = Math.max(-32767, Math.min(32767, samples[i] * 32767))
      }
      let s = ''
      const bytes = new Uint8Array(stereo.buffer)
      for (let i = 0; i < bytes.length; i += 16384) s += String.fromCharCode(...bytes.subarray(i, i + 16384))
      return [start, btoa(s)]
    })
  }
}
if (import.meta.env.DEV && location.search.includes('render=1')) capture()
else import('./player')
