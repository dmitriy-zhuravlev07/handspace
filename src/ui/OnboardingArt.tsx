import type { CSSProperties, ReactNode } from 'react'

/**
 * Illustrations for the onboarding cards. They borrow the interface's own look — glass
 * tiles, the camera's hand skeleton, a shrunken copy of the layout — so what the card
 * shows is what the visitor will find on screen.
 */

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

// ─── Scene icons (24 × 24) ────────────────────────────────────────────────

const SCENE_ICONS: Record<string, ReactNode> = {
  light: (
    <>
      <circle cx="12" cy="12" r="4" {...stroke} />
      <path {...stroke} d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
    </>
  ),
  field: (
    <>
      {[5, 9.5, 14, 18.5].map((y) =>
        [5, 9.5, 14, 18.5].map((x) => (
          <circle key={`${x}-${y}`} cx={x + (Math.abs(x - 12) < 4 && Math.abs(y - 12) < 4 ? (x < 12 ? -1.2 : 1.2) : 0)} cy={y} r="1.1" fill="currentColor" />
        )),
      )}
    </>
  ),
  trace: <path {...stroke} d="M3 16c3-8 6-8 7.5-3s4.5 5 6-1 3.5-5 4.5-3" />,
  orbit: (
    <>
      <circle cx="12" cy="12" r="3.2" {...stroke} />
      <ellipse cx="12" cy="12" rx="10" ry="4.2" {...stroke} transform="rotate(-20 12 12)" />
      <circle cx="20.2" cy="9" r="1.4" fill="currentColor" />
    </>
  ),
  nodes: (
    <>
      <rect x="2.5" y="4" width="7" height="5.5" rx="1.8" {...stroke} />
      <rect x="14.5" y="14.5" width="7" height="5.5" rx="1.8" {...stroke} />
      <path {...stroke} d="M9.5 6.8c5 0 0 10.4 5 10.4" />
    </>
  ),
}

export function ArtScenes({ names, inputs }: { names: Record<string, string>; inputs: string[] }) {
  return (
    <div className="oba oba-scenes">
      <div className="oba-tiles">
        {Object.keys(SCENE_ICONS).map((id, i) => (
          <div key={id} className="oba-tile" style={{ '--i': i } as CSSProperties}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {SCENE_ICONS[id]}
            </svg>
            <span>{names[id]}</span>
          </div>
        ))}
      </div>
      <div className="oba-inputs">
        {inputs.map((label, i) => (
          <span key={label} className="oba-chip" data-on={i === 0}>
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}

// ─── Hand skeleton (the camera overlay's style) ───────────────────────────

type P = [number, number]
const BONES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
]
/** Thumb and index: the two fingers that matter, drawn in the accent colour. */
const KEY = new Set([1, 2, 3, 4, 5, 6, 7, 8])

const OPEN: P[] = [
  [52, 104], [38, 94], [27, 82], [20, 69], [17, 57],
  [40, 61], [36, 45], [34, 33], [33, 22],
  [52, 58], [52, 40], [52, 27], [52, 16],
  [63, 61], [66, 45], [67, 34], [68, 25],
  [72, 67], [78, 55], [81, 46], [83, 38],
]
const PINCH: P[] = [
  [52, 104], [38, 94], [29, 83], [25, 71], [26, 61],
  [40, 61], [37, 48], [31, 47], [27, 57],
  [52, 58], [52, 40], [52, 27], [52, 16],
  [63, 61], [66, 45], [67, 34], [68, 25],
  [72, 67], [78, 55], [81, 46], [83, 38],
]

function Skeleton({ pts, pinched }: { pts: P[]; pinched: boolean }) {
  const cursor: P = pinched ? [26.5, 59] : [24, 41]
  return (
    <svg viewBox="0 0 100 112" className="oba-hand" aria-hidden="true">
      {BONES.map(([a, b]) => (
        <line
          key={`${a}-${b}`}
          x1={pts[a][0]}
          y1={pts[a][1]}
          x2={pts[b][0]}
          y2={pts[b][1]}
          className={KEY.has(a) && KEY.has(b) ? 'oba-bone oba-bone-key' : 'oba-bone'}
        />
      ))}
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === 4 || i === 8 ? 2.6 : 1.6} className={KEY.has(i) ? 'oba-joint oba-joint-key' : 'oba-joint'} />
      ))}
      {/* The cursor: between thumb and index */}
      <g transform={`translate(${cursor[0]} ${cursor[1]})`}>
        <circle r={pinched ? 7 : 9} className={pinched ? 'oba-reticle oba-reticle-on' : 'oba-reticle'} />
        <circle r="1.8" className={pinched ? 'oba-dot-on' : 'oba-dot'} />
      </g>
    </svg>
  )
}

function Frame({ children, label, on }: { children: ReactNode; label: string; on?: boolean }) {
  return (
    <figure className="oba-frame" data-on={on || undefined}>
      <span className="oba-corner" data-c="tl" />
      <span className="oba-corner" data-c="tr" />
      <span className="oba-corner" data-c="bl" />
      <span className="oba-corner" data-c="br" />
      {children}
      <figcaption>{label}</figcaption>
    </figure>
  )
}

export function ArtPinch({ open, closed }: { open: string; closed: string }) {
  return (
    <div className="oba oba-pair">
      <Frame label={open}>
        <Skeleton pts={OPEN} pinched={false} />
      </Frame>
      <svg className="oba-arrow" viewBox="0 0 24 12" aria-hidden="true">
        <path {...stroke} d="M2 6h18m-4-4 4 4-4 4" />
      </svg>
      <Frame label={closed} on>
        <Skeleton pts={PINCH} pinched />
      </Frame>
    </div>
  )
}

// ─── Touch ────────────────────────────────────────────────────────────────

export function ArtTouch({ one, two }: { one: string; two: string }) {
  return (
    <div className="oba oba-pair">
      <Frame label={one}>
        <svg viewBox="0 0 100 112" aria-hidden="true">
          <path d="M28 82C40 52 58 40 76 36" className="oba-trail" />
          <path {...stroke} className="oba-accent" d="M68 32l9 4-6 7" />
          <circle cx="28" cy="82" r="11" className="oba-touch" />
          <circle cx="28" cy="82" r="3.5" className="oba-dot-on" />
        </svg>
      </Frame>
      <span className="oba-gap" />
      <Frame label={two} on>
        <svg viewBox="0 0 100 112" aria-hidden="true">
          <path {...stroke} className="oba-accent" d="M38 66 22 82m0-9v9h9M62 46l16-16m-9 0h9v9" />
          <circle cx="40" cy="64" r="10" className="oba-touch" />
          <circle cx="40" cy="64" r="3.2" className="oba-dot-on" />
          <circle cx="60" cy="48" r="10" className="oba-touch" />
          <circle cx="60" cy="48" r="3.2" className="oba-dot-on" />
        </svg>
      </Frame>
    </div>
  )
}

// ─── Layout maps ──────────────────────────────────────────────────────────

function Badge({ n }: { n: number }) {
  return <span className="oba-badge">{n}</span>
}

function Legend({ items }: { items: string[] }) {
  return (
    <div className="oba-legend">
      {items.map((label, i) => (
        <span key={label}>
          <Badge n={i + 1} />
          {label}
        </span>
      ))}
    </div>
  )
}

export function ArtLayout({ labels }: { labels: { tabs: string; guide: string; camera: string; settings: string } }) {
  return (
    <div className="oba oba-map">
      <div className="oba-screen">
        <div className="oba-m-tabs">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} data-on={i === 0} />
          ))}
          <Badge n={1} />
        </div>
        <div className="oba-m-guide">
          <i />
          <i />
          <i />
          <Badge n={2} />
        </div>
        <div className="oba-m-cam">
          <Skeleton pts={OPEN} pinched={false} />
          <Badge n={3} />
        </div>
        <div className="oba-m-panel">
          <i />
          <i />
          <i />
          <i />
          <Badge n={4} />
        </div>
        <div className="oba-m-scene" />
      </div>
      <Legend items={[labels.tabs, labels.guide, labels.camera, labels.settings]} />
    </div>
  )
}

export function ArtLayoutPhone({ labels }: { labels: { tabs: string; guide: string; camera: string; settings: string } }) {
  return (
    <div className="oba oba-map oba-map-phone">
      <div className="oba-phone">
        <div className="oba-p-top">
          <div className="oba-m-tabs">
            {[0, 1, 2].map((i) => (
              <span key={i} data-on={i === 0} />
            ))}
            <Badge n={1} />
          </div>
          <span className="oba-p-btn">
            ?<Badge n={2} />
          </span>
        </div>
        <span className="oba-p-btn oba-p-cam">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="7" width="12" height="10" rx="3" {...stroke} />
            <path {...stroke} d="M15 11l5-3v8l-5-3" />
          </svg>
          <Badge n={3} />
        </span>
        <div className="oba-m-scene" />
        <div className="oba-p-sheet">
          <b />
          <i />
          <Badge n={4} />
        </div>
      </div>
      <Legend items={[labels.tabs, labels.guide, labels.camera, labels.settings]} />
    </div>
  )
}

// ─── Privacy: camera → this browser, nothing to the cloud ─────────────────

export function ArtPrivacy({ camera, local, cloud }: { camera: string; local: string; cloud: string }) {
  return (
    <div className="oba oba-flow">
      <div className="oba-node">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="7" width="12" height="10" rx="3" {...stroke} />
          <path {...stroke} d="M15 11l5-3v8l-5-3" />
          <circle cx="9" cy="12" r="2" {...stroke} />
        </svg>
        <span>{camera}</span>
      </div>
      <span className="oba-link" />
      <div className="oba-node oba-node-main">
        <div className="oba-browser">
          <i />
          <i />
          <i />
          <Skeleton pts={PINCH} pinched />
        </div>
        <span>{local}</span>
      </div>
      <span className="oba-link oba-link-cut">
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path {...stroke} d="M3 3l6 6M9 3l-6 6" />
        </svg>
      </span>
      <div className="oba-node oba-node-off">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path {...stroke} d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.2 9.4 4.3 4.3 0 0 0 7 18Z" />
        </svg>
        <span>{cloud}</span>
      </div>
    </div>
  )
}
