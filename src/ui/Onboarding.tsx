import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { create } from 'zustand'
import { useT } from '../i18n'
import { ControlsGuide } from './ControlsGuide'
import { Glass } from './Glass'
import { ArtLayout, ArtLayoutPhone, ArtPinch, ArtPrivacy, ArtScenes, ArtTouch } from './OnboardingArt'
import { PHONE_QUERY, useMedia } from './useMedia'

/**
 * First-visit introduction: a few short cards with illustrations drawn in the interface's
 * own style — the five scenes, how to steer (pinch, or touch), where things are, and that
 * the camera stays local. Shown once; the "?" button brings it back.
 */

const STORAGE_KEY = 'handspace.onboarding'

function seen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'done'
  } catch {
    return false
  }
}

function markSeen() {
  try {
    localStorage.setItem(STORAGE_KEY, 'done')
  } catch {
    // Private mode or blocked storage: it simply shows again next time.
  }
}

export const useOnboarding = create<{ open: boolean; guide: boolean }>(() => ({ open: false, guide: false }))
export const openOnboarding = () => useOnboarding.setState({ open: true, guide: false })

function closeOnboarding() {
  markSeen()
  useOnboarding.setState({ open: false })
}

interface Step {
  key: string
  title: string
  text: string
  art: ReactNode
}

interface OnboardingProps {
  sceneRef: RefObject<HTMLDivElement | null>
  controlsRef: RefObject<HTMLDivElement | null>
}

export function Onboarding({ sceneRef, controlsRef }: OnboardingProps) {
  const t = useT()
  const o = t.onboarding
  const open = useOnboarding((s) => s.open)
  const phone = useMedia(PHONE_QUERY)
  const touch = useMedia('(pointer: coarse)')
  const [index, setIndex] = useState(0)
  const backdrop = useRef<HTMLDivElement>(null)
  const primary = useRef<HTMLButtonElement>(null)

  // First visit: open once the interface has settled in.
  useEffect(() => {
    if (seen()) return
    const timer = window.setTimeout(() => useOnboarding.setState({ open: true }), 900)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (open) setIndex(0)
  }, [open])

  const steps: Step[] = [
    {
      key: 'welcome',
      title: o.welcome.title,
      text: o.welcome.text,
      art: <ArtScenes names={t.tabs} inputs={[o.welcome.hand, o.welcome.mouse, o.welcome.touch]} />,
    },
    touch
      ? { key: 'touch', title: o.touch.title, text: o.touch.text, art: <ArtTouch one={o.touch.one} two={o.touch.two} /> }
      : { key: 'pinch', title: o.pinch.title, text: o.pinch.text, art: <ArtPinch open={o.pinch.open} closed={o.pinch.closed} /> },
    phone
      ? { key: 'layout', title: o.layout.title, text: o.layout.textPhone, art: <ArtLayoutPhone labels={o.layout} /> }
      : { key: 'layout', title: o.layout.title, text: o.layout.text, art: <ArtLayout labels={o.layout} /> },
    {
      key: 'privacy',
      title: o.privacy.title,
      text: o.privacy.text,
      art: <ArtPrivacy camera={o.privacy.camera} local={o.privacy.local} cloud={o.privacy.cloud} />,
    },
  ]
  const last = index === steps.length - 1
  const step = steps[index]

  useLayoutEffect(() => {
    const dialog = backdrop.current
    const scene = sceneRef.current
    const controls = controlsRef.current
    if (!open || !dialog || !scene || !controls) return

    const previous = document.activeElement
    scene.inert = true
    controls.inert = true
    primary.current?.focus({ preventScroll: true })

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeOnboarding()
      else if (e.key === 'ArrowRight') setIndex((i) => Math.min(steps.length - 1, i + 1))
      else if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1))
      else if (e.key === 'Tab') {
        const buttons = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
        const current = buttons.findIndex((button) => button === document.activeElement)
        const next = current < 0
          ? (e.shiftKey ? buttons.length - 1 : 0)
          : (current + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length
        buttons[next]?.focus()
      } else return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      scene.inert = false
      controls.inert = false
      const restore = previous instanceof HTMLElement && previous !== document.body && previous.isConnected
        ? previous
        : controls.querySelector<HTMLElement>('.tab[aria-selected="true"]')
      restore?.focus({ preventScroll: true })
    }
  }, [open, steps.length, sceneRef, controlsRef])

  if (!open) return null

  return (
    <div
      ref={backdrop}
      className="ob-backdrop"
      onClick={(e) => e.target === e.currentTarget && closeOnboarding()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Glass
        as="section"
        className="ob-card"
        radius={30}
        bezel={24}
        refraction={46}
        frost={12}
        role="dialog"
        aria-modal="true"
        aria-label={o.aria}
      >
        <div className="ob-top">
          <span className="ob-step">{o.step(index + 1, steps.length)}</span>
          <button type="button" className="ob-skip" onClick={closeOnboarding}>
            {o.skip}
          </button>
        </div>
        <div key={step.key + index} className="ob-body">
          <div className="ob-art">{step.art}</div>
          <h2 className="ob-title">{step.title}</h2>
          <p className="ob-text">{step.text}</p>
        </div>
        <div className="ob-foot">
          <div className="ob-dots" aria-hidden="true">
            {steps.map((s, i) => (
              <span key={s.key + i} data-on={i === index} />
            ))}
          </div>
          <div className="ob-actions">
            {index > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setIndex(index - 1)}>
                {o.back}
              </button>
            )}
            <button
              ref={primary}
              type="button"
              className="btn btn-accent btn-sm"
              onClick={() => (last ? closeOnboarding() : setIndex(index + 1))}
            >
              {last ? o.start : o.next}
            </button>
          </div>
        </div>
      </Glass>
    </div>
  )
}

/**
 * Small screens: the "?" opens the gesture guide (hidden there to save room), with a
 * chip at the top that starts the full introduction.
 */
export function GuidePopover() {
  const t = useT()
  const open = useOnboarding((s) => s.guide)
  const phone = useMedia(PHONE_QUERY)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') useOnboarding.setState({ guide: false })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Back on a wide screen the guide is always visible: drop the popover.
  useEffect(() => {
    if (!phone && open) useOnboarding.setState({ guide: false })
  }, [phone, open])

  if (!open || !phone) return null
  return (
    <div className="guide-pop-backdrop" onClick={(e) => e.target === e.currentTarget && useOnboarding.setState({ guide: false })}>
      <div className="guide-pop" role="dialog" aria-label={t.guide.popTitle}>
        <div className="guide-pop-head">
          <span className="guide-pop-titles">
            <span className="guide-pop-sub">{t.guide.popSub}</span>
            <span className="guide-pop-title">{t.guide.popTitle}</span>
          </span>
          <Glass as="div" className="help-btn-wrap" radius={26} bezel={14} refraction={30} frost={5}>
            <button
              type="button"
              className="help-btn"
              aria-label={t.guide.close}
              title={t.guide.close}
              onClick={() => useOnboarding.setState({ guide: false })}
            >
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </Glass>
        </div>
        <Glass as="div" className="intro-chip-wrap" radius={20} bezel={14} refraction={30} frost={8}>
          <button type="button" className="intro-chip" onClick={openOnboarding}>
            <span className="intro-chip-icon" aria-hidden="true">
              ?
            </span>
            <span className="intro-chip-text">
              <b>{t.onboarding.chipTitle}</b>
              <span>{t.onboarding.chipSub}</span>
            </span>
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </Glass>
        <ControlsGuide />
      </div>
    </div>
  )
}

/**
 * Small round "?". Wide screens show it beside the brand (the centred tabs leave no room
 * in the corner) and it opens the introduction; on small screens it sits in the corner
 * and toggles the gesture guide, which leads on to the introduction.
 */
export function HelpButton({ placement }: { placement: 'brand' | 'corner' }) {
  const t = useT()
  const phone = useMedia(PHONE_QUERY)
  const guide = useOnboarding((s) => s.guide)
  const toGuide = placement === 'corner' && phone
  const label = toGuide ? t.guide.aria : t.onboarding.help
  return (
    <Glass as="div" className="help-btn-wrap rise" data-placement={placement} radius={26} bezel={14} refraction={30} frost={5}>
      <button
        type="button"
        className="help-btn"
        aria-label={label}
        title={label}
        aria-expanded={toGuide ? guide : undefined}
        data-on={toGuide && guide}
        onClick={() => (toGuide ? useOnboarding.setState({ guide: !guide }) : openOnboarding())}
      >
        ?
      </button>
    </Glass>
  )
}
