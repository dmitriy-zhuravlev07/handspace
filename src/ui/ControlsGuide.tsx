import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import { useT } from '../i18n'
import { useApp } from '../state/appStore'
import { Glass } from './Glass'
import { useMedia } from './useMedia'

const STORAGE_KEY = 'handspace.guide.section'

type Glyph = 'point' | 'pinch' | 'drag' | 'release' | 'lost' | 'press' | 'hold' | 'tap' | 'zoom2' | 'wire'

const stroke = {
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

/** Line glyphs in the HUD style: index finger arc on top, thumb arc below. */
const GLYPHS: Record<Glyph, ReactNode> = {
  point: (
    <path
      {...stroke}
      d="M11 17V8.5a1.8 1.8 0 0 1 3.6 0V15M14.6 14V6.8a1.8 1.8 0 0 1 3.6 0V14M18.2 14.5V8.6a1.8 1.8 0 0 1 3.6 0v9.6c0 5-3.2 8.3-7.4 8.3-3.2 0-5.2-1.6-6.8-4.3l-2.5-4.3a1.7 1.7 0 0 1 2.9-1.8L11 19"
    />
  ),
  pinch: (
    <>
      <path {...stroke} d="M6 8c6 0 10 3 12 8M6 24c6 0 10-3 12-8" />
      <circle cx="18" cy="16" r="2.4" fill="#fff" />
      <path {...stroke} d="M23 16h3M21.5 11.5l2-2M21.5 20.5l2 2" opacity="0.6" />
    </>
  ),
  drag: (
    <>
      <path {...stroke} d="M4 9c4.5 0 7.5 2.6 9 7M4 23c4.5 0 7.5-2.6 9-7" />
      <circle cx="13" cy="16" r="2.2" fill="#fff" />
      <path {...stroke} d="M18 16h10M25 12.5l3.5 3.5-3.5 3.5" />
    </>
  ),
  release: (
    <>
      <path {...stroke} d="M6 8c5.5 0 9 2.4 11 5.5M6 24c5.5 0 9-2.4 11-5.5" />
      <path {...stroke} d="M21 11.5l4-2.5M21 20.5l4 2.5M22 16h4" opacity="0.6" />
    </>
  ),
  lost: (
    <>
      <rect x="3.5" y="6.5" width="17" height="19" rx="3.5" {...stroke} strokeDasharray="2.2 2.6" />
      <circle cx="12" cy="16" r="2" fill="currentColor" opacity="0.5" />
      <path {...stroke} d="M16 16h12M24.5 12.5 28 16l-3.5 3.5" />
    </>
  ),
  hold: (
    <>
      <path {...stroke} d="M5 9c4.5 0 7.5 2.6 9 7M5 23c4.5 0 7.5-2.6 9-7" />
      <circle cx="14" cy="16" r="2.2" fill="#fff" />
      <path {...stroke} d="M22.5 9.5a7 7 0 1 1-1.8 12.6" />
      <path {...stroke} d="M23.5 16h2" opacity="0.6" />
    </>
  ),
  tap: (
    <>
      <circle cx="21" cy="16" r="7.5" {...stroke} opacity="0.55" />
      <circle cx="21" cy="16" r="3" {...stroke} />
      <path {...stroke} d="M3 10c3.2 0 5.4 1.6 6.6 4.5M3 22c3.2 0 5.4-1.6 6.6-4.5" />
      <circle cx="10" cy="16" r="1.8" fill="#fff" />
    </>
  ),
  zoom2: (
    <>
      <path {...stroke} d="M2.5 9.5c2.6 0 4.3 1.4 5.3 3.8M2.5 18.5c2.6 0 4.3-1.4 5.3-3.8" />
      <circle cx="8.2" cy="14" r="1.6" fill="#fff" />
      <path {...stroke} d="M29.5 13.5c-2.6 0-4.3 1.4-5.3 3.8M29.5 22.5c-2.6 0-4.3-1.4-5.3-3.8" />
      <circle cx="23.8" cy="18" r="1.6" fill="#fff" />
      <path {...stroke} d="M12 16h8M12 16l2-2M20 16l-2 2" opacity="0.7" />
    </>
  ),
  wire: (
    <>
      <circle cx="6" cy="10" r="2.6" {...stroke} />
      <circle cx="26" cy="22" r="2.6" fill="currentColor" />
      <path {...stroke} d="M8.6 10c8 0 7 12 14.8 12" />
      <circle cx="16" cy="16" r="1.6" fill="#fff" />
    </>
  ),
  press: (
    <>
      <rect x="4" y="17" width="24" height="10" rx="5" {...stroke} opacity="0.7" />
      <path {...stroke} d="M9 4c4 0 6.5 2 7.5 5.5M23 4c-4 0-6.5 2-7.5 5.5" />
      <circle cx="16" cy="11" r="2" fill="#fff" />
    </>
  ),
}

/** Which gestures each scene explains, in order. Texts live in the dictionary. */
const SCENE_GESTURES = {
  light: ['drag', 'release'],
  field: ['drag', 'hold', 'release'],
  trace: ['pinch', 'drag', 'release'],
  orbit: ['drag', 'tap', 'zoom2'],
  nodes: ['wire', 'drag', 'tap', 'zoom2'],
} as const

const COMMON = ['point', 'press', 'lost'] as const

type Section = 'scene' | 'basics'

function readOpen(): Section | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v === 'scene' || v === 'basics' || v === 'none') return v === 'none' ? null : v
  } catch {
    // Storage unavailable: fall through to the default.
  }
  return 'scene'
}

type Entry = { glyph: Glyph; title: string; text: string; mouse: string }

function Item({ glyph, title, text, mouse }: Entry) {
  return (
    <li className="guide-item">
      <span className="guide-glyph" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          {GLYPHS[glyph]}
        </svg>
      </span>
      <span className="guide-text">
        <span className="guide-item-title">
          {title}
          {mouse && <kbd>{mouse}</kbd>}
        </span>
        <span className="guide-item-desc">{text}</span>
      </span>
    </li>
  )
}

interface CardProps {
  title: string
  sub: string
  glyph: Glyph
  open: boolean
  accent?: boolean
  delay: string
  showLabel: string
  hideLabel: string
  onToggle: () => void
  items: Entry[]
  /** Re-keys the list so it animates in when the scene changes. */
  listKey?: string
}

function GuideCard({ title, sub, glyph, open, accent, delay, showLabel, hideLabel, onToggle, items, listKey }: CardProps) {
  const bodyId = useId()
  return (
    <Glass
      as="section"
      className="guide rise"
      data-open={open}
      data-accent={accent || undefined}
      radius={24}
      bezel={18}
      refraction={36}
      frost={8}
      style={{ '--d': delay } as CSSProperties}
      aria-label={title}
    >
      <button
        type="button"
        className="guide-head"
        aria-expanded={open}
        aria-controls={bodyId}
        title={open ? hideLabel : showLabel}
        onClick={onToggle}
      >
        <span className="guide-badge" aria-hidden="true">
          <svg viewBox="0 0 32 32" fill="none">
            {GLYPHS[glyph]}
          </svg>
        </span>
        <span className="guide-titles">
          <span className="guide-title">{title}</span>
          <span className="guide-sub">{sub}</span>
        </span>
        <svg className="guide-chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div id={bodyId} className="guide-body" inert={!open}>
        <div className="guide-inner">
          <ul key={listKey} className="guide-list">
            {items.map((it) => (
              <Item key={it.glyph} {...it} />
            ))}
          </ul>
        </div>
      </div>
    </Glass>
  )
}

/**
 * Two dropdowns above the camera: the gestures of the open scene, and the basics that
 * work everywhere. Only one is open at a time, so neither ever needs scrolling.
 */
export function ControlsGuide() {
  const t = useT()
  const tab = useApp((s) => s.tab)
  const [open, setOpen] = useState<Section | null>(readOpen)
  // Touch screens show what a finger does instead of the mouse action.
  const touch = useMedia('(pointer: coarse)')
  type Raw = { title: string; text: string; mouse: string; touch: string }
  const entry = (e: Raw) => ({ title: e.title, text: e.text, mouse: touch ? e.touch : e.mouse })
  const scene = t.guide.scenes[tab] as Record<string, Raw>
  const sceneTitle = t.guide.sceneTitle(t.tabs[tab])

  const toggle = (section: Section) =>
    setOpen((cur) => {
      const next = cur === section ? null : section
      try {
        localStorage.setItem(STORAGE_KEY, next ?? 'none')
      } catch {
        // Not persisted; the dropdowns still work.
      }
      return next
    })

  return (
    <>
      <GuideCard
        title={sceneTitle}
        sub={touch ? t.guide.sceneSubTouch : t.guide.sceneSub}
        glyph="pinch"
        accent
        delay="0.14s"
        open={open === 'scene'}
        showLabel={t.guide.show(sceneTitle)}
        hideLabel={t.guide.hide(sceneTitle)}
        onToggle={() => toggle('scene')}
        listKey={tab}
        items={SCENE_GESTURES[tab].map((g) => ({ glyph: g, ...entry(scene[g]) }))}
      />
      <GuideCard
        title={t.guide.basicsTitle}
        sub={t.guide.basicsSub}
        glyph="point"
        delay="0.18s"
        open={open === 'basics'}
        showLabel={t.guide.show(t.guide.basicsTitle)}
        hideLabel={t.guide.hide(t.guide.basicsTitle)}
        onToggle={() => toggle('basics')}
        items={COMMON.map((g) => ({ glyph: g, ...entry(t.guide.common[g]) }))}
      />
    </>
  )
}
