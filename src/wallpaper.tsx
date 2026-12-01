import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent, RefObject } from 'react'
import { ChevronDown, ChevronUp, ImagePlus, RotateCcw } from 'lucide-react'
import { supportsImage } from './data'
import { backgrounds, defaultWallpaper, materials, wallpaperRanges } from './wallpaper-model'
import type { Adjustment, Wallpaper } from './wallpaper-model'
import { ChoiceMenu, Glass, RangeControl, Segments } from './appearance-ui'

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
        let weight = 0
        for (let i = 0; i < data.length; i += 4) {
          const influence = i < 16 * 6 * 4 ? 2 : 1
          light += Math.min(255, (data[i] * .2126 + data[i + 1] * .7152 + data[i + 2] * .0722) * brightness / 100) * influence
          weight += influence
        }
        setDetected(light / weight > 145 ? 'dark' : 'light')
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

export function WallpaperImage({ value, url, ink, visible, imageRef, softened }: {
  value: Wallpaper; url: string; ink: string; visible: boolean; softened?: boolean; imageRef: RefObject<HTMLImageElement | null>
}) {
  const position = `${value.x}% ${value.y}%`
  return <div className="wallpaper-image" data-ink={ink} data-visible={visible} aria-hidden="true">
    <img ref={imageRef} src={url} alt="" draggable={false} style={{
      objectPosition: position, transformOrigin: position,
      transform: `scale(${value.zoom})`,
      filter: `brightness(${value.brightness}%) blur(${softened ? Math.max(value.blur, 12) : value.blur}px)`,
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

const tones = [{ value:'theme', label:'随主题' }, { value:'light', label:'浅色' }, { value:'dark', label:'深色' }] as const
const inks = [{ value: 'auto', label: '自动' }, { value: 'light', label: '浅色' }, { value: 'dark', label: '深色' }] as const

type Point = { x: number; y: number }
const geometry = (points: Map<number, Point>) => {
  const [first, second] = [...points.values()]
  return second
    ? { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2, distance: Math.hypot(first.x - second.x, first.y - second.y) }
    : { ...first, distance: 0 }
}
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

const editorTabs = [{ value:'position', label:'位置' }, { value:'picture', label:'画面' }, { value:'material', label:'材质' }] as const
const adjustments = {
  position: ['zoom', 'x', 'y'],
  picture: ['blur', 'brightness', 'shade'],
  material: ['glass', 'frost'],
}
type EditorTab = typeof editorTabs[number]['value']

export function WallpaperEditor({ value, onChange, onSave, onCancel, imageRef }: {
  value: Wallpaper; onChange: (value: Wallpaper) => void; onSave: (wallpaper: Wallpaper) => Promise<void>
  onCancel: () => void; imageRef: RefObject<HTMLImageElement | null>
}) {
  const [tab, setTab] = useState<EditorTab>('picture')
  const [expanded, setExpanded] = useState(true)
  const [positioning, setPositioning] = useState(false)
  const [undo, setUndo] = useState<Wallpaper[]>([])
  const rangeEdit = useRef(false)
  const gestureRecorded = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const filePicker = useRef<HTMLInputElement>(null)
  const points = useRef(new Map<number, Point>())
  const gesture = useRef<{ origin: ReturnType<typeof geometry>; value: Wallpaper } | null>(null)
  const latest = useRef(value)
  latest.current = value

  function remember() {
    const before = latest.current
    setUndo(stack => [...stack.slice(-29), before])
  }

  function update(next: Wallpaper, record = true) {
    if (record) remember()
    latest.current = next
    onChange(next)
  }

  function rebase() {
    gesture.current = points.current.size ? { origin: geometry(points.current), value: latest.current } : null
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current
    const image = imageRef.current
    if (!start || !image?.naturalWidth || !points.current.has(event.pointerId) || busy) return
    points.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const next = geometry(points.current)
    const rect = event.currentTarget.getBoundingClientRect()
    const scale = Math.max(rect.width / image.naturalWidth, rect.height / image.naturalHeight)
    const zoom = start.origin.distance > 0
      ? clamp(start.value.zoom * next.distance / start.origin.distance, ...wallpaperRanges.zoom)
      : start.value.zoom
    const position = (axis: 'x' | 'y', size: number, intrinsic: number, edge: number) => {
      const oldOverflow = intrinsic * scale * start.value.zoom - size
      const overflow = intrinsic * scale * zoom - size
      if (overflow < 1) return start.value[axis]
      const anchor = start.origin[axis] - edge
      const source = (anchor + oldOverflow * start.value[axis] / 100) / start.value.zoom
      return clamp((source * zoom - (next[axis] - edge)) / overflow * 100, 0, 100)
    }
    if (!gestureRecorded.current) { remember(); gestureRecorded.current = true }
    update({ ...latest.current, zoom, x: position('x', rect.width, image.naturalWidth, rect.left), y: position('y', rect.height, image.naturalHeight, rect.top) }, false)
  }

  async function apply() {
    setBusy(true)
    setError('')
    try { await onSave(latest.current) }
    catch { setError('保存失败，请检查浏览器的可用存储空间后重试。') }
    finally { setBusy(false) }
  }

  return <>
    {positioning && <div className="wallpaper-stage" aria-hidden="true"
      onPointerDown={event => {
        if (!value.image || busy || event.button !== 0 || points.current.size >= 2) return
        if (!points.current.size) gestureRecorded.current = false
        points.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
        rebase()
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={move}
      onLostPointerCapture={event => { if (points.current.delete(event.pointerId)) rebase() }}/>}
    <Glass as="section" layer="sheet" className="wallpaper-sheet" aria-busy={busy} aria-label="壁纸编辑器">
      <header className="sheet-heading">
        <button className="button secondary" disabled={busy} onClick={onCancel}>取消</button>
        <button className="icon-button sheet-grip" type="button" aria-label={expanded ? '隐藏调节面板' : '展开调节面板'} aria-expanded={expanded} onClick={() => { setPositioning(false); points.current.clear(); rebase(); setExpanded(open => !open) }}>
          壁纸编辑 {expanded ? <ChevronDown size={17}/> : <ChevronUp size={17}/>}
        </button>
        <button className="button primary" disabled={busy} onClick={() => void apply()}>完成</button>
      </header>
      {positioning && <div className="wallpaper-actions wallpaper-position-active">
        <span>拖动或双指缩放壁纸</span>
        <button className="button secondary" onClick={() => { setPositioning(false); points.current.clear(); rebase(); setExpanded(true) }}>锁定位置</button>
      </div>}
      <div className="wallpaper-controls" hidden={!expanded}>
        <Segments label="壁纸参数" value={tab} options={editorTabs} onChange={setTab}/>
        <div className="wallpaper-actions">
          {tab === 'picture' && <button className="button secondary" disabled={busy} onClick={() => filePicker.current?.click()}><ImagePlus size={18}/> 选择本地图片</button>}
          {tab === 'position' && <button className="button secondary" disabled={!value.image || busy} onClick={() => { setPositioning(true); setExpanded(false) }}>调整位置</button>}
          <button className="button secondary" disabled={!undo.length || busy} onClick={() => {
            const previous = undo.at(-1)
            if (previous) { update(previous, false); setUndo(stack => stack.slice(0,-1)) }
          }}>撤销</button>
          <button className="button secondary" disabled={busy} onClick={() => { setError(''); update(defaultWallpaper) }}><RotateCcw size={16}/> 重置</button>
          <input ref={filePicker} hidden type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp" onChange={async event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (!file) return
            if (!supportsImage(file.type)) { setError('请选择浏览器可显示的 JPG、PNG、WebP 等图片。'); return }
            const source = URL.createObjectURL(file)
            setBusy(true)
            try {
              const image = new window.Image()
              image.src = source
              await image.decode()
              setError('')
              update({ ...latest.current, image: file, x: 50, y: 50, zoom: 1 })
            } catch { setError('此图片无法解码，请选择另一张。') }
            finally { URL.revokeObjectURL(source); setBusy(false) }
          }}/>
        </div>
        {tab === 'picture' && <><ChoiceMenu label="页面背景" value={value.contentSurface ?? value.scope} options={backgrounds} onChange={background => {
          if (background === 'solid' || background === 'glass') update({ ...latest.current, scope: 'home', contentSurface: background })
          else update({ ...latest.current, scope: background, contentSurface: undefined })
        }}/>
        {value.contentSurface === 'solid' && <Segments label="内容页颜色" value={value.contentTone ?? 'theme'} options={tones}
          onChange={contentTone => update({ ...latest.current, contentTone })}/>}
        <ChoiceMenu label="文字与图标" value={value.ink} options={inks} onChange={ink => update({ ...latest.current, ink })}/></>}
        {tab === 'material' && <Segments label="玻璃材质" value={value.material ?? 'clear'} options={materials} onChange={material => update({ ...latest.current, material })}/>}
        <div onPointerDownCapture={event => {
          if ((event.target as Element).matches('input[type=range]')) { remember(); rangeEdit.current = true }
        }} onPointerUpCapture={() => { rangeEdit.current = false }} onPointerCancelCapture={() => { rangeEdit.current = false }}>
          {sliders.filter(({ key }) => adjustments[tab].includes(key)).map(({ key, label, unit, step }) => <RangeControl key={key} label={label} value={value[key]} unit={unit}
            min={wallpaperRanges[key][0]} max={wallpaperRanges[key][1]} step={step} reset={defaultWallpaper[key]}
            onChange={setting => update({ ...latest.current, [key]: setting }, !rangeEdit.current)}/>)}
        </div>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
    </Glass>
  </>
}
