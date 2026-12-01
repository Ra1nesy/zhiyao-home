import { createElement, useEffect, useId, useRef, useState } from 'react'
import type { ComponentPropsWithRef, CSSProperties, PointerEvent, ReactNode } from 'react'
import { Check, ChevronDown, ChevronLeft, Plus, RotateCcw, X } from 'lucide-react'
import { liftDialog, motionEnabled, settleDialog } from './motion'

const dialogs: HTMLDialogElement[] = []

export function topDialog() { return dialogs.at(-1) }

function showDialog(dialog: HTMLDialogElement) {
  dialog.dataset.backdrop = dialogs.length ? 'nested' : 'base'
  dialog.showModal()
  dialogs.push(dialog)
  return () => {
    const index = dialogs.indexOf(dialog)
    if (index >= 0) dialogs.splice(index, 1)
    if (dialogs[0]) dialogs[0].dataset.backdrop = 'base'
    if (dialog.open) dialog.close()
  }
}

type SurfaceTag = 'a' | 'article' | 'button' | 'div' | 'dialog' | 'nav' | 'section'
export function Glass<T extends SurfaceTag>({ as, className = '', layer = as === 'dialog' ? 'sheet' : as === 'nav' ? 'float' : 'content', ...props }: { as: T; layer?: 'content' | 'group' | 'float' | 'sheet' } & ComponentPropsWithRef<T>) {
  return createElement(as, { ...props, 'data-glass-layer': layer, className: ('glass ' + className).trim() })
}

export function PageHeading({ title, back, room, description, action }: {
  title: string; back?: string; room?: string; description?: string; action?: ReactNode
}) {
  return <div className="page-title">
    {back && <a className="back-control button secondary" href={back} aria-label="返回"><ChevronLeft size={20}/> 返回</a>}
    <header className="page-heading" data-room={room}>
      <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
      {action}
    </header>
  </div>
}

type Option<T extends string> = { value: T; label: string }

export function Segments<T extends string>({ label, value, options, onChange, sliding = false }: {
  label: string; value: T; options: readonly Option<T>[]; onChange: (value: T) => void; sliding?: boolean
}) {
  const id = useId()
  return <fieldset className={'segments' + (sliding ? ' sliding-segments' : '')}>
    <legend className={sliding ? 'visually-hidden' : undefined}>{label}</legend>
    <div style={sliding ? { '--segment-count': options.length, '--segment-index': options.findIndex(option => option.value === value) } as CSSProperties : undefined}>
    {sliding && <span className="segment-lens" aria-hidden="true"/>}
    {options.map(option => <label key={option.value}>
      <input type="radio" name={id} checked={value === option.value} onChange={() => onChange(option.value)}/>
      <span>{option.label}</span>
    </label>)}
  </div></fieldset>
}

export function ChoiceMenu<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly Option<T>[]; onChange: (value: T) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const id = useId()
  useEffect(() => {
    if (!open || !ref.current) return
    const close = showDialog(ref.current)
    const animation = liftDialog(ref.current)
    return () => { animation?.cancel(); close() }
  }, [open])
  return <>
    <button className="button secondary choice-trigger" type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
      {label}<span>{options.find(option => option.value === value)?.label ?? value}</span><ChevronDown size={16}/>
    </button>
    {open && <Glass as="dialog" ref={ref} className="choice-sheet" aria-labelledby={id}
      onCancel={event => { event.preventDefault(); setOpen(false) }} onClick={event => { if (event.target === ref.current) setOpen(false) }}>
      <div className="dialog-body">
        <header className="dialog-head"><h2 id={id}>{label}</h2><button type="button" className="icon-button" aria-label="关闭" onClick={() => setOpen(false)}><X size={20}/></button></header>
        {options.map(option => <button className="menu-choice" type="button" key={option.value} aria-pressed={option.value === value}
          onClick={() => { onChange(option.value); setOpen(false) }}>
          {option.label}{option.value === value && <Check size={18}/>}
        </button>)}
      </div>
    </Glass>}
  </>
}

export function RangeControl({ label, value, min, max, step = 1, unit = '', reset, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; unit?: string; reset: number; onChange: (value: number) => void
}) {
  const id = useId()
  const display = Number(value.toFixed(2)) + unit
  return <div className="range-control">
    <label htmlFor={id}>{label}</label><output htmlFor={id}>{display}</output>
    <button className="icon-button" type="button" aria-label={`重置${label}`} disabled={value === reset} onClick={() => onChange(reset)}><RotateCcw size={15}/></button>
    <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={display}
      style={{ '--range-fill': `${(value - min) / (max - min) * 100}%` } as CSSProperties} onChange={event => onChange(event.target.valueAsNumber)}/>
  </div>
}

export function SwitchRow({ label, checked, onChange }: {
  label: string; checked: boolean; onChange: (checked: boolean) => void
}) {
  return <label className="setting-row settings-control">
    {label}<input className="switch" type="checkbox" role="switch" checked={checked} onChange={event => onChange(event.target.checked)}/>
  </label>
}

export function Modal({ children, title, onClose, wide = false, className = '' }: { children: ReactNode; title: string; onClose: () => void; wide?: boolean; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const headingId = useId()
  const drag = useRef<{ id: number; start: number; offset: number; time: number } | undefined>(undefined)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const close = showDialog(dialog)
    const animation = wide ? undefined : liftDialog(dialog)
    return () => { animation?.cancel(); close() }
  }, [])

  function beginDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || !ref.current) return
    ref.current.getAnimations().forEach(animation => animation.cancel())
    drag.current = { id: event.pointerId, start: event.clientY, offset: 0, time: event.timeStamp }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current || current.id !== event.pointerId || !ref.current) return
    current.offset = Math.max(0, event.clientY - current.start)
    if (motionEnabled()) ref.current.style.transform = `translateY(${current.offset}px)`
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current || current.id !== event.pointerId || !ref.current) return
    drag.current = undefined
    const { offset, time } = current
    if (event.type === 'pointerup' && (offset > 105 || (offset > 42 && offset / Math.max(1, event.timeStamp - time) > .65))) {
      onClose()
      ref.current?.style.removeProperty('transform')
    } else {
      settleDialog(ref.current, offset)
    }
  }

  return <Glass as="dialog" ref={ref} aria-labelledby={headingId} className={wide ? 'wide ' + className : className} onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === ref.current) onClose() }}>
    <div className="dialog-grip" aria-hidden="true" onPointerDown={beginDrag} onPointerMove={moveDrag}
      onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}/>
    <div className="dialog-body">
      <header className="dialog-head"><h2 id={headingId}>{title}</h2><button type="button" className="icon-button" aria-label="关闭" onClick={onClose}><X size={21}/></button></header>
      {children}
    </div>
  </Glass>
}

export function JournalAdd({ label, onClick }: { label: string; onClick: () => void }) {
  return <Glass as="button" type="button" layer="float" className="journal-add icon-button" aria-label={label} onClick={onClick}><Plus size={24}/></Glass>
}
