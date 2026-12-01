import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import { ImagePlus, Move, RotateCcw } from 'lucide-react'
import { supportsImage } from './data'
import { defaultWallpaper, wallpaperRanges } from './wallpaper-model'
import type { Adjustment, Wallpaper } from './wallpaper-model'

export function useImage(image?: Blob) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!image) { setUrl(''); return }
    const local = URL.createObjectURL(image)
    setUrl(local)
    return () => URL.revokeObjectURL(local)
  }, [image])
  return url
}

export function useViewportRatio() {
  const getRatio = () => window.innerWidth / Math.max(1, window.innerHeight)
  const [ratio, setRatio] = useState(getRatio)
  useEffect(() => {
    const resize = () => setRatio(getRatio())
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  return ratio
}

export function useWallpaperInk(wallpaper: Wallpaper, url: string, ratio: number) {
  const [detected, setDetected] = useState<'light' | 'dark'>('light')
  const { ink, x, y, zoom, brightness } = wallpaper
  useEffect(() => {
    if (ink !== 'auto' || !url) return
    let active = true
    const image = new window.Image()
    const timer = window.setTimeout(() => {
      image.onload = () => {
        if (!active) return
        const { naturalWidth: width, naturalHeight: height } = image
        const cropWidth = Math.min(width, height * ratio) / zoom
        const cropHeight = Math.min(height, width / ratio) / zoom
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 16
        const painter = canvas.getContext('2d', { willReadFrequently: true })
        if (!painter) return
        painter.fillStyle = '#808080'
        painter.fillRect(0, 0, 16, 16)
        painter.drawImage(image, (width - cropWidth) * x / 100, (height - cropHeight) * y / 100, cropWidth, cropHeight, 0, 0, 16, 16)
        const { data } = painter.getImageData(0, 0, 16, 16)
        let light = 0
        for (let i = 0; i < data.length; i += 4) {
          light += (data[i] * .2126 + data[i + 1] * .7152 + data[i + 2] * .0722) * brightness / 100
        }
        setDetected(light / 256 > 145 ? 'dark' : 'light')
      }
      image.src = url
    }, 100)
    return () => { active = false; clearTimeout(timer); image.onload = null }
  }, [ink, url, ratio, x, y, zoom, brightness])
  return ink === 'auto' ? detected : ink
}

export function glassStyle(wallpaper: Wallpaper): CSSProperties {
  return { '--glass-level': wallpaper.glass + '%', '--glass-frost': wallpaper.frost + 'px' } as CSSProperties
}

export function WallpaperImage({ value, url, ink }: { value: Wallpaper; url: string; ink: string }) {
  const position = `${value.x}% ${value.y}%`
  return <div className="wallpaper-image" data-ink={ink} aria-hidden="true">
    <img src={url} alt="" draggable={false} style={{
      objectPosition: position, transformOrigin: position,
      transform: `scale(${value.zoom * (1 + value.blur / 220)})`,
      filter: `brightness(${value.brightness}%) blur(${value.blur}px)`,
    }}/>
    <span style={{ opacity: value.shade / 100 }}/>
  </div>
}

const sliders: { key: Adjustment; label: string; unit: string; step?: number }[] = [
  { key: 'zoom', label: '缩放', unit: '×', step: .05 },
  { key: 'x', label: '水平定位', unit: '%' },
  { key: 'y', label: '垂直定位', unit: '%' },
  { key: 'blur', label: '壁纸模糊', unit: ' px' },
  { key: 'brightness', label: '亮度', unit: '%' },
  { key: 'shade', label: '遮罩透明度', unit: '%' },
  { key: 'glass', label: '玻璃不透明度', unit: '%' },
  { key: 'frost', label: '玻璃模糊', unit: ' px' },
]

export function WallpaperEditor({ initial, ready, onSave }: {
  initial: Wallpaper; ready: boolean; onSave: (wallpaper: Wallpaper) => Promise<void>
}) {
  const [value, setValue] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const url = useImage(value.image)
  const ratio = useViewportRatio()
  const ink = useWallpaperInk(value, url, ratio)
  const drag = useRef<{ id: number; x: number; y: number; startX: number; startY: number } | null>(null)

  function move(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    if (!start || start.id !== event.pointerId) return
    const { clientWidth, clientHeight } = event.currentTarget
    const image = event.currentTarget.querySelector('img')
    if (!image?.naturalWidth) return
    const clamp = (coordinate: number) => Math.round(Math.max(0, Math.min(100, coordinate)))
    const cover = Math.max(clientWidth / image.naturalWidth, clientHeight / image.naturalHeight) * value.zoom
    const offsetX = Math.max(0, image.naturalWidth * cover - clientWidth)
    const offsetY = Math.max(0, image.naturalHeight * cover - clientHeight)
    setValue(current => ({
      ...current,
      x: offsetX > 1 ? clamp(start.startX - (event.clientX - start.x) * 100 / offsetX) : current.x,
      y: offsetY > 1 ? clamp(start.startY - (event.clientY - start.y) * 100 / offsetY) : current.y,
    }))
  }

  async function apply(next: Wallpaper) {
    setBusy(true)
    setError('')
    try { await onSave(next); setValue(next) }
    catch { setError('保存失败，请检查浏览器的可用存储空间后重试。') }
    finally { setBusy(false) }
  }

  return <div className="wallpaper-editor">
    <div className="wallpaper-preview-panel">
      <div className="wallpaper-preview" data-ink={url ? ink : undefined} data-image={Boolean(url)} style={{ ...glassStyle(value), aspectRatio: ratio, '--preview-width': `${Math.min(290, ratio * 228)}px` } as CSSProperties}
        onPointerDown={event => {
          if (!url || !event.isPrimary || event.button !== 0) return
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: value.x, startY: value.y }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={move}
        onLostPointerCapture={() => { drag.current = null }}>
        {url && <WallpaperImage value={value} url={url} ink={ink}/>}
        <div className="preview-sample"><span>首页预览</span><strong>知遥的小屋</strong><div><Move size={16}/> {url ? '拖动取景' : '默认背景'}</div></div>
      </div>
      <p className="settings-copy">预览按当前屏幕比例裁剪。缩放和拖动只改变取景，原图会保留。</p>
      <label className="wallpaper-file"><ImagePlus size={19}/> 选择本地图片
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp" disabled={busy} onChange={async event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (!file) return
          if (!supportsImage(file.type)) { setError('请选择此浏览器可显示的 JPG、PNG、WebP 等图片。'); return }
          const source = URL.createObjectURL(file)
          setBusy(true)
          try {
            const image = new window.Image()
            image.src = source
            await image.decode()
            setError('')
            setValue(current => ({ ...current, image: file, x: 50, y: 50, zoom: 1 }))
          } catch { setError('此图片无法解码，请选择另一张。') }
          finally { URL.revokeObjectURL(source); setBusy(false) }
        }}/>
      </label>
    </div>
    <div className="wallpaper-controls">
      <label className="setting-row">应用范围<select value={value.scope} onChange={e => setValue({ ...value, scope: e.target.value as Wallpaper['scope'] })}><option value="home">仅首页</option><option value="global">全局</option></select></label>
      <label className="setting-row">文字与图标<select value={value.ink} onChange={e => setValue({ ...value, ink: e.target.value as Wallpaper['ink'] })}><option value="auto">自动</option><option value="light">浅色</option><option value="dark">深色</option></select></label>
      {sliders.map(({ key, label, unit, step }) => <label className="range-setting" key={key}>
        <span>{label}<span className="range-value" aria-hidden="true">{value[key]}{unit}</span></span>
        <input type="range" min={wallpaperRanges[key][0]} max={wallpaperRanges[key][1]} step={step ?? 1} value={value[key]}
          onChange={e => setValue({ ...value, [key]: e.target.valueAsNumber })}/>
      </label>)}
      {error && <p role="alert" className="error">{error}</p>}
      <div className="wallpaper-actions">
        <button className="button secondary" disabled={!ready || busy} onClick={() => void apply(defaultWallpaper)}><RotateCcw size={16}/> 恢复默认</button>
        <button className="button primary" disabled={!ready || busy} onClick={() => void apply(value)}>保存外观</button>
      </div>
    </div>
  </div>
}
