const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
export const spring = 'cubic-bezier(.22, 1.22, .38, 1)'
const settle = 280

export function motionEnabled() {
  return !reduceMotion.matches && document.documentElement.dataset.motion !== 'off'
}

export function animateRoom(main: HTMLElement, from: DOMRect | undefined, target: HTMLElement | null) {
  if (!motionEnabled()) return
  if (!from || !target || !from.width || !from.height) {
    return main.animate([{ transform: 'translateY(7px)', opacity: .92 }, { transform: 'none', opacity: 1 }],
      { duration: 180, easing: 'ease-out' })
  }
  const to = target.getBoundingClientRect()
  const x = from.left - to.left
  const y = from.top - to.top
  return target.animate([
    { transform: `translate(${x}px,${y}px) scale(${from.width / to.width},${from.height / to.height})`, opacity: .78 },
    { transform: 'none', opacity: 1 },
  ], { duration: settle, easing: spring })
}

export function animateDock(lens: HTMLElement, previous: number) {
  lens.getAnimations().forEach(animation => animation.cancel())
  if (!motionEnabled()) return
  const next = lens.getBoundingClientRect().left
  const delta = previous - next
  if (Math.abs(delta) < 1) return
  lens.animate([
    { translate: `${delta}px`, scale: '1' },
    { translate: `${delta * .28}px`, scale: '1.09 .95', offset: .38, easing: spring },
    { translate: '0px', scale: '1' },
  ], { duration: settle })
}

export function liftDialog(dialog: HTMLDialogElement) {
  if (!motionEnabled()) return
  return dialog.animate([
    { transform: 'translateY(22px) scale(.96)', opacity: .75 },
    { transform: 'none', opacity: 1 },
  ], { duration: settle, easing: spring })
}

export function settleDialog(dialog: HTMLDialogElement, distance: number) {
  dialog.style.removeProperty('transform')
  if (!motionEnabled()) return
  dialog.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], { duration: settle, easing: spring })
}
