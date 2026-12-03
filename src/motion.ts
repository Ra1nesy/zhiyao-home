const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
export const ease = 'cubic-bezier(0.2, 0, 0, 1)'
const duration = 180

export function motionEnabled() {
  return !reduceMotion.matches && document.documentElement.dataset.motion !== 'off'
}

export function animateRoom(main: HTMLElement) {
  if (!motionEnabled()) return
  return main.animate(
    [{ transform: 'translateY(8px)' }, { transform: 'none' }],
    { duration, easing: ease },
  )
}

export function animateDock(lens: HTMLElement, previous: number) {
  lens.getAnimations().forEach(animation => animation.cancel())
  if (!motionEnabled()) return
  const next = lens.getBoundingClientRect().left
  const delta = previous - next
  if (Math.abs(delta) < 1) return
  lens.animate(
    [{ translate: `${delta}px` }, { translate: '0px' }],
    { duration, easing: ease },
  )
}

export function liftDialog(dialog: HTMLDialogElement) {
  if (!motionEnabled()) return
  return dialog.animate(
    [{ transform: 'translateY(18px)' }, { transform: 'none' }],
    { duration: 200, easing: ease },
  )
}

export function settleDialog(dialog: HTMLDialogElement, distance: number) {
  dialog.style.removeProperty('transform')
  if (!motionEnabled()) return
  dialog.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], { duration: 160, easing: ease })
}
