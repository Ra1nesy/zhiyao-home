import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { android, readDisplayGeometry } from './platform'

const textEntry = 'input:not([readonly]):is([type="text"],[type="search"],[type="number"],[type="url"],[type="email"],[type="password"],:not([type])),textarea,[contenteditable="true"]'

export function useDisplayGeometry() {
  const [display, setDisplay] = useState<Awaited<ReturnType<typeof readDisplayGeometry>>>({})
  const [browserKeyboard, setBrowserKeyboard] = useState(false)
  const [keyboardHeight, setKeyboardHeight] = useState<number>()
  useEffect(() => {
    let live = true
    let wait: number | undefined
    const viewport = window.visualViewport
    const touch = matchMedia('(pointer:coarse)')
    const measure = () => {
      if (!live) return
      const height = viewport?.height
      const keyboard = touch.matches && document.activeElement?.matches(textEntry) && height !== undefined && innerHeight - height > 85
      setBrowserKeyboard(Boolean(keyboard))
      setKeyboardHeight(keyboard && height ? height : undefined)
      if (android) void readDisplayGeometry().then(value => { if (live) setDisplay(value) }).catch(() => {})
    }
    const refresh = () => {
      measure()
      clearTimeout(wait)
      wait = window.setTimeout(measure, 420)
    }
    const events = ['resize', 'pageshow', 'focusin', 'focusout']
    for (const event of events) window.addEventListener(event, refresh)
    viewport?.addEventListener('resize', refresh)
    refresh()
    return () => {
      live = false
      clearTimeout(wait)
      for (const event of events) window.removeEventListener(event, refresh)
      viewport?.removeEventListener('resize', refresh)
    }
  }, [])
  const styles = {} as Record<string, string>
  for (const side of ['top','right','bottom','left'] as const) {
    const inset = display[side]
    if (inset !== undefined) styles['--safe-area-inset-' + side] = inset + 'px'
  }
  if (display.radius) styles['--screen-bottom-radius'] = display.radius + 'px'
  if (keyboardHeight) styles['--keyboard-height'] = keyboardHeight + 'px'
  else if (android && display.keyboard && display.ime) {
    // When WebView already resized its viewport, use that smaller height directly.
    styles['--keyboard-height'] = `min(100dvh, ${Math.max(180, screen.height - display.ime)}px)`
  }
  return { keyboard: browserKeyboard || Boolean(display.keyboard), styles: styles as CSSProperties }
}
