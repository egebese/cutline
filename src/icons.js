import {
  Download,
  Maximize,
  Minimize,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Music2,
  Volume2,
  VolumeX,
  Sun,
  CloudRain,
  CloudFog,
  Snowflake,
  Waves,
  CloudLightning,
  RotateCcw,
  SlidersHorizontal,
  X,
  ArrowUpRight,
  CircleHelp,
  ChevronRight,
  Focus,
  MonitorPlay,
  ArrowRight,
} from 'lucide'
const icons = {
  Download,
  Maximize,
  Minimize,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Music2,
  Volume2,
  VolumeX,
  Sun,
  CloudRain,
  CloudFog,
  Snowflake,
  Waves,
  CloudLightning,
  RotateCcw,
  SlidersHorizontal,
  X,
  ArrowUpRight,
  CircleHelp,
  ChevronRight,
  Focus,
  MonitorPlay,
  ArrowRight,
}
export function icon(name, size = 17) {
  const parts = icons[name]
    .map(
      ([el, attrs]) =>
        '<' +
        el +
        ' ' +
        Object.entries(attrs)
          .map(([name, v]) => name + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('')
  return `<svg aria-hidden="true" width="${size}" height="${size}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" viewBox="0 0 24 24">${parts}</svg>`
}
