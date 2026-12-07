/**
 * Instrument for the Light scene: a top view of the orbit (azimuth) and a side view
 * of the elevation arc. Azimuth 0° is the side facing the viewer.
 */

const DEG = Math.PI / 180

const DIAL = { cx: 58, cy: 58, r: 48 }
const ARC = { ox: 140, oy: 104, r: 90 }

function polar(cx: number, cy: number, r: number, a: number): [number, number] {
  return [cx + r * Math.sin(a), cy + r * Math.cos(a)]
}

const dialTicks = Array.from({ length: 72 }, (_, i) => {
  const a = i * 5 * DEG
  const major = i % 18 === 0
  const [x1, y1] = polar(DIAL.cx, DIAL.cy, DIAL.r, a)
  const [x2, y2] = polar(DIAL.cx, DIAL.cy, DIAL.r - (major ? 7 : i % 2 === 0 ? 3.5 : 2), a)
  return { x1, y1, x2, y2, major }
})

const arcTicks = Array.from({ length: 19 }, (_, i) => {
  const a = i * 5 * DEG
  const major = i % 3 === 0
  const len = major ? 7 : 3.5
  return {
    x1: ARC.ox + ARC.r * Math.cos(a),
    y1: ARC.oy - ARC.r * Math.sin(a),
    x2: ARC.ox + (ARC.r - len) * Math.cos(a),
    y2: ARC.oy - (ARC.r - len) * Math.sin(a),
    major,
  }
})

export function OrbitDial({ azimuth, elevation, label }: { azimuth: number; elevation: number; label: string }) {
  const az = azimuth * DEG
  const el = elevation * DEG
  // Top view: the light comes closer to the centre as it climbs.
  const [lx, ly] = polar(DIAL.cx, DIAL.cy, (DIAL.r - 14) * Math.cos(el) + 4, az)
  const ex = ARC.ox + (ARC.r - 14) * Math.cos(el)
  const ey = ARC.oy - (ARC.r - 14) * Math.sin(el)

  return (
    <svg viewBox="0 0 240 116" role="img" aria-label={label}>
      <defs>
        <radialGradient id="od-glow">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.35" stopColor="#7df9ff" />
          <stop offset="1" stopColor="#7df9ff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Azimuth: top view */}
      <circle className="dial-guide" cx={DIAL.cx} cy={DIAL.cy} r={DIAL.r - 14} strokeDasharray="1 3" />
      {dialTicks.map((t, i) => (
        <line key={i} className={t.major ? 'tick tick-major' : 'tick'} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} />
      ))}
      <rect x={DIAL.cx - 3.5} y={DIAL.cy - 3.5} width="7" height="7" rx="1.5" fill="rgba(255,255,255,0.75)" />
      <line className="beam" x1={DIAL.cx} y1={DIAL.cy} x2={lx} y2={ly} />
      <circle cx={lx} cy={ly} r="9" fill="url(#od-glow)" opacity="0.7" />
      <circle cx={lx} cy={ly} r="3" fill="#fff" />
      {/* Viewer position marker */}
      <path d={`M ${DIAL.cx - 4} ${DIAL.cy + DIAL.r + 9} l 4 -5 l 4 5 z`} fill="rgba(255,255,255,0.35)" />

      {/* Elevation: side view */}
      <path
        className="dial-guide"
        d={`M ${ARC.ox + ARC.r - 14} ${ARC.oy} A ${ARC.r - 14} ${ARC.r - 14} 0 0 0 ${ARC.ox} ${ARC.oy - ARC.r + 14}`}
        strokeDasharray="1 3"
      />
      {arcTicks.map((t, i) => (
        <line key={i} className={t.major ? 'tick tick-major' : 'tick'} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} />
      ))}
      <line x1={ARC.ox - 4} y1={ARC.oy} x2={ARC.ox + ARC.r + 4} y2={ARC.oy} stroke="rgba(255,255,255,0.18)" />
      <rect x={ARC.ox - 3.5} y={ARC.oy - 9} width="7" height="9" rx="1.5" fill="rgba(255,255,255,0.75)" />
      <line className="beam" x1={ARC.ox} y1={ARC.oy - 4} x2={ex} y2={ey} />
      <circle cx={ex} cy={ey} r="9" fill="url(#od-glow)" opacity="0.7" />
      <circle cx={ex} cy={ey} r="3" fill="#fff" />
      <text className="label" x={ARC.ox + ARC.r + 3} y={ARC.oy + 3}>
        0
      </text>
      <text className="label" x={ARC.ox - 2} y={ARC.oy - ARC.r - 5} textAnchor="middle">
        90
      </text>
    </svg>
  )
}
