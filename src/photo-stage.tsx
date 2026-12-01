import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, RefObject } from 'react'
import { motionEnabled, spring } from './motion'

type Point = { x: number; y: number }
type Pose = Point & { scale: number }
const fitted: Pose = { x: 0, y: 0, scale: 1 }
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function spread(points: Map<number, Point>) {
  const [first, second] = [...points.values()]
  return second ? { x:(first.x + second.x) / 2, y:(first.y + second.y) / 2, distance:Math.hypot(first.x-second.x, first.y-second.y) }
    : { ...first, distance:0 }
}

function pictureBounds(id: string) {
  return document.querySelector(`[data-picture="${CSS.escape(id)}"] img`)?.getBoundingClientRect()
}

function offset(source: DOMRect, target: DOMRect) {
  return `translate(${source.left + source.width / 2 - target.left - target.width / 2}px,${source.top + source.height / 2 - target.top - target.height / 2}px) scale(${source.width / target.width},${source.height / target.height})`
}

export function closePicture(image: HTMLImageElement | null, id: string, close: () => void) {
  const target = pictureBounds(id)
  if (!motionEnabled() || !image || !target?.width || !target.height || target.bottom < 0 || target.top > innerHeight) { close(); return }
  if (image.dataset.closing) return
  const current = image.getBoundingClientRect()
  const style = image.style.transform
  image.dataset.closing = 'true'
  image.getAnimations().forEach(animation => animation.cancel())
  image.style.transform = 'none'
  const base = image.getBoundingClientRect()
  image.style.transform = style
  if (!base.width || !base.height) { close(); return }
  const animation = image.animate([
    { transform:offset(current,base) }, { transform:offset(target,base), opacity:.6, borderRadius:'14px' },
  ], { duration:200, easing:'cubic-bezier(.3,.65,.35,1)', fill:'forwards' })
  void animation.finished.then(close, () => { delete image.dataset.closing })
}

export function PhotoStage({ id, url, title, original, image, initial, onStep }: {
  id: string; url: string; title: string; original: boolean; image: RefObject<HTMLImageElement | null>
  initial: RefObject<boolean>; onStep: (delta: number) => void
}) {
  const [pose, setPose] = useState(fitted)
  const [moving, setMoving] = useState(false)
  const current = useRef(pose)
  const points = useRef(new Map<number, Point>())
  const gesture = useRef<{ start: ReturnType<typeof spread>; pose: Pose } | null>(null)
  const multi = useRef(false)

  function update(next: Pose) { current.current = next; setPose(next) }
  useEffect(() => {
    current.current = fitted
    setPose(fitted)
    points.current.clear()
    gesture.current = null
    setMoving(false)
  }, [id, original])

  function rebase() {
    gesture.current = points.current.size ? { start:spread(points.current), pose:current.current } : null
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const first = gesture.current
    if (!first || !points.current.has(event.pointerId)) return
    points.current.set(event.pointerId, { x:event.clientX, y:event.clientY })
    const next = spread(points.current)
    const scale = first.start.distance > 0 ? clamp(first.pose.scale * next.distance / first.start.distance, 1, 4) : first.pose.scale
    const rect = image.current
    const x = first.pose.x + next.x - first.start.x
    const y = first.pose.y + next.y - first.start.y
    const maxX = (rect?.offsetWidth ?? 0) * (scale - 1) / 2
    const maxY = (rect?.offsetHeight ?? 0) * (scale - 1) / 2
    update({ scale, x:scale > 1 ? clamp(x,-maxX,maxX) : multi.current ? 0 : clamp(x*.35,-70,70), y:clamp(y,-maxY,maxY) })
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    if (!points.current.delete(event.pointerId)) return
    if (points.current.size) { rebase(); return }
    setMoving(false)
    if (event.type === 'pointerup' && !multi.current && current.current.scale === 1 && Math.abs(current.current.x) > 23) {
      onStep(current.current.x < 0 ? 1 : -1)
    }
    if (current.current.scale === 1) update(fitted)
    rebase()
  }

  return <div className={'preview-image photo-stage' + (original ? ' original-size' : '')} data-moving={moving} data-zoomed={pose.scale > 1}
    onPointerDown={event => {
      if (original || event.button !== 0 || points.current.size >= 2 || image.current?.dataset.closing) return
      if (!points.current.size) multi.current = false
      points.current.set(event.pointerId,{ x:event.clientX, y:event.clientY })
      if (points.current.size > 1) multi.current = true
      rebase()
      setMoving(true)
      event.currentTarget.setPointerCapture(event.pointerId)
    }} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
    onDoubleClick={() => { if (!original) update(current.current.scale > 1 ? fitted : { ...fitted, scale:2 }) }}>
    <img ref={image} src={url} alt={title} draggable={false}
      style={{ transform:original ? undefined : `translate(${pose.x}px,${pose.y}px) scale(${pose.scale})` }}
      onLoad={event => {
        if (!initial.current) return
        initial.current = false
        const element = event.currentTarget
        const source = pictureBounds(id)
        const to = element.getBoundingClientRect()
        if (!motionEnabled() || !source?.width || !source.height || !to.width || !to.height) return
        element.animate([{ transform:offset(source,to), borderRadius:'14px' }, { transform:'none' }],
          { duration:280, easing:spring })
      }}/>
  </div>
}
