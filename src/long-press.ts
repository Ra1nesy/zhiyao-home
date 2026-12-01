import { useEffect, useRef } from 'react'
import type { MouseEvent, PointerEvent } from 'react'

export function useLongPress<T extends HTMLElement>(activate?: () => void) {
  const timer = useRef<number | undefined>(undefined)
  const point = useRef({ x: 0, y: 0 })
  const held = useRef(false)
  const clear = () => clearTimeout(timer.current)
  useEffect(() => clear, [])
  return {
    onPointerDown(event: PointerEvent<T>) {
      clear()
      held.current = false
      if (!activate || !event.isPrimary || event.button !== 0) return
      point.current = { x: event.clientX, y: event.clientY }
      timer.current = window.setTimeout(() => { held.current = true; activate() }, 510)
    },
    onPointerMove(event: PointerEvent<T>) {
      if (Math.hypot(event.clientX - point.current.x, event.clientY - point.current.y) > 9) clear()
    },
    onPointerUp: clear, onPointerCancel: clear, onPointerLeave: clear,
    onContextMenu(event: MouseEvent<T>) { if (activate) event.preventDefault() },
    onClickCapture(event: MouseEvent<T>) {
      if (held.current && event.detail !== 0) { event.preventDefault(); event.stopPropagation() }
      held.current = false
    },
  }
}
