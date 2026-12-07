import { useLayoutEffect, useRef, type PointerEvent, type ReactNode } from 'react'

const DRAG_SLOP = 6
const FLICK_DISTANCE = 24
const FLICK_SPEED = 0.55 // CSS pixels per millisecond.
const FLICK_WINDOW = 90

interface Drag {
  id: number
  startX: number
  startY: number
  lastY: number
  lastTime: number
  velocity: number
  travel: number
  active: boolean
}

interface SettingsSheetHandleProps {
  open: boolean
  label: string
  controlsId: string
  onToggle: () => void
  children: ReactNode
}

function resetPosition(panel: HTMLElement) {
  delete panel.dataset.dragging
  panel.style.removeProperty('--sheet-drag-rows')
  panel.style.removeProperty('--sheet-drag-opacity')
}

export function SettingsSheetHandle({ open, label, controlsId, onToggle, children }: SettingsSheetHandleProps) {
  const handle = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const skipClick = useRef(false)
  const direction = open ? 1 : -1

  useLayoutEffect(() => {
    const panel = handle.current?.parentElement
    return () => {
      drag.current = null
      if (panel) resetPosition(panel)
    }
  }, [open])

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0 || drag.current) return
    skipClick.current = false

    drag.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastY: event.clientY,
      lastTime: event.timeStamp,
      velocity: 0,
      travel: 0,
      active: false,
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current
    const panel = event.currentTarget.parentElement
    if (!current || current.id !== event.pointerId || !panel) return

    const distance = (event.clientY - current.startY) * direction
    if (!current.active) {
      const horizontal = Math.abs(event.clientX - current.startX)
      if (Math.max(horizontal, Math.abs(distance)) < DRAG_SLOP) return
      skipClick.current = true
      if (distance <= horizontal) {
        drag.current = null
        return
      }
      const body = event.currentTarget.nextElementSibling
      const scroller = body?.firstElementChild
      if (!body || !scroller) return
      current.travel = open
        ? body.getBoundingClientRect().height
        : Math.min(scroller.scrollHeight, Number.parseFloat(getComputedStyle(scroller).maxHeight))
      if (!(current.travel > 0)) return

      current.active = true
      event.currentTarget.setPointerCapture(event.pointerId)
      panel.dataset.dragging = 'true'
    }

    const dragged = Math.min(1, Math.max(0, distance / current.travel))
    const progress = open ? 1 - dragged : dragged
    panel.style.setProperty('--sheet-drag-rows', `${progress}fr`)
    panel.style.setProperty('--sheet-drag-opacity', String(Math.min(1, progress * 3)))
    current.velocity = ((event.clientY - current.lastY) * direction) / Math.max(1, event.timeStamp - current.lastTime)
    current.lastY = event.clientY
    current.lastTime = event.timeStamp
  }

  const finishDrag = (event: PointerEvent<HTMLDivElement>, released: boolean) => {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    drag.current = null
    if (!current.active) return

    const panel = event.currentTarget.parentElement
    if (panel) resetPosition(panel)
    const distance = (event.clientY - current.startY) * direction
    const threshold = Math.max(48, Math.min(88, current.travel * 0.24))
    const flick = distance >= FLICK_DISTANCE && current.velocity >= FLICK_SPEED
      && event.timeStamp - current.lastTime < FLICK_WINDOW
    if (released && (distance >= threshold || flick)) onToggle()
  }

  return (
    <div
      ref={handle}
      className="sheet-handle"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => finishDrag(event, true)}
      onPointerCancel={(event) => finishDrag(event, false)}
      onPointerLeave={(event) => {
        if (!drag.current?.active) finishDrag(event, false)
      }}
      onLostPointerCapture={(event) => {
        if (event.target === event.currentTarget) finishDrag(event, false)
      }}
      onClick={(event) => {
        if (!skipClick.current || event.detail === 0) onToggle()
      }}
    >
      <button type="button" className="sheet-toggle" aria-expanded={open} aria-controls={controlsId} aria-label={label}>
        <span className="sheet-grabber" aria-hidden="true" />
      </button>
      {children}
    </div>
  )
}
