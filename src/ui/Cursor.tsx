import { useEffect, useRef } from 'react'
import { useT } from '../i18n'
import { useHand } from '../input/hand/handStore'
import { pointer, secondPointer, twoHand, usePointerUi } from '../input/pointer'

// Four arcs with gaps: circumference of r=18 is ~113.1, split into 4 × (20 + 8.27).
const ARC = 20
const GAP = (2 * Math.PI * 18) / 4 - ARC

/**
 * Reticle cursor shared by mouse and hand. Position and pinch progress are written
 * every frame, outside React. With a hand, an outer ring fills as the fingers close.
 */
export function Cursor() {
  const t = useT()
  const ref = useRef<HTMLDivElement>(null)
  const coords = useRef<HTMLSpanElement>(null)
  const progress = useRef<SVGCircleElement>(null)
  const second = useRef<HTMLDivElement>(null)
  const link = useRef<SVGLineElement>(null)
  const phase = usePointerUi((s) => s.phase)
  const present = usePointerUi((s) => s.present)
  const overScene = usePointerUi((s) => s.overScene)
  const source = usePointerUi((s) => s.source)
  const disarmed = useHand((s) => s.disarmed)
  const alt = useHand((s) => s.alt)

  // Over the interface the mouse uses the system cursor; the hand always needs ours.
  const visible = present && (phase === 'grab' || overScene || source === 'hand')

  useEffect(() => {
    let raf = 0
    const tick = () => {
      const el = ref.current
      if (el) {
        el.style.transform = `translate3d(${pointer.x * window.innerWidth}px, ${pointer.y * window.innerHeight}px, 0)`
        el.style.setProperty('--pinch', pointer.source === 'hand' ? pointer.pinch.toFixed(3) : '0')
      }
      progress.current?.setAttribute('stroke-dashoffset', String(1 - (pointer.source === 'hand' ? pointer.pinch : 0)))
      // Second hand: a smaller reticle, and a link between the hands while both pinch.
      const s2 = second.current
      const show2 = secondPointer.present && pointer.source === 'hand'
      if (s2) {
        s2.style.transform = `translate3d(${secondPointer.x * window.innerWidth}px, ${secondPointer.y * window.innerHeight}px, 0)`
        s2.dataset.visible = String(show2)
        s2.dataset.pinch = String(secondPointer.pinched)
      }
      const l = link.current
      if (l) {
        l.style.opacity = twoHand.active && show2 ? '1' : '0'
        l.setAttribute('x1', String(pointer.x * window.innerWidth))
        l.setAttribute('y1', String(pointer.y * window.innerHeight))
        l.setAttribute('x2', String(secondPointer.x * window.innerWidth))
        l.setAttribute('y2', String(secondPointer.y * window.innerHeight))
      }
      if (coords.current && pointer.phase === 'grab') {
        coords.current.textContent = `X ${pointer.x.toFixed(3)}  Y ${pointer.y.toFixed(3)}`
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <>
      <svg className="hand-link" aria-hidden="true">
        <line ref={link} />
      </svg>
      <div ref={second} className="cursor-second" data-visible="false" aria-hidden="true">
        <span />
      </div>
    <div
      ref={ref}
      className="cursor"
      data-phase={phase}
      data-source={source}
      data-disarmed={disarmed}
      data-alt={alt}
      data-visible={visible}
      aria-hidden="true"
    >
      <svg className="reticle" viewBox="0 0 48 48" fill="none">
        <circle
          ref={progress}
          className="reticle-progress"
          cx="24"
          cy="24"
          r="22.5"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset="1"
          transform="rotate(-90 24 24)"
        />
        <g className="reticle-arcs">
          <circle
            cx="24"
            cy="24"
            r="18"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeDasharray={`${ARC} ${GAP}`}
            strokeDashoffset={ARC / 2}
            strokeLinecap="round"
          />
        </g>
        <path d="M24 2v5M24 41v5M2 24h5M41 24h5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
        <circle className="reticle-core" cx="24" cy="24" r="2" fill="currentColor" />
      </svg>
      <span ref={coords} className="cursor-coords" />
      <span className="cursor-tip">{t.cursor.openFingers}</span>
    </div>
    </>
  )
}
