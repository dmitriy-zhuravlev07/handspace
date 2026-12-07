import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import { getT, useT } from '../i18n'
import { onGesture, pointer, twoHand } from '../input/pointer'
import { useGrab } from '../input/useGrab'
import { graphOut, history, signals, tickGraph } from './engine'
import { createsCycle, layoutOf, useGraph, type GLink, type GNode } from './graphStore'
import { NodeCard, paintCards } from './NodeCard'
import { NODE_TYPES, NODE_W, PALETTES, PORT_Y } from './nodeTypes'

/**
 * The node editor: a DOM layer over the WebGL reactor. Cards and wires are HTML/SVG for
 * crisp text; all interaction goes through the shared pointer (mouse or hand), so a pinch
 * on a port pulls a wire exactly like a mouse drag does.
 */

type Pt = { x: number; y: number }

const ZOOM = { min: 0.55, max: 1.7 }
/** A dragged wire snaps to an input port within this many screen px. */
const SNAP_PX = 46
/** Pulling a grabbed wire this far (screen px) cuts it. */
const CUT_PX = 48
const TAP_MS = 450
const TAP_PX = 10
/** A hand jitters while pinching: judge its taps by net displacement, more leniently. */
const HAND_TAP_MS = 650
const HAND_TAP_PX = 18
const PULSES = 3

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

export const outPort = (n: GNode): Pt => ({ x: n.x + NODE_W, y: n.y + PORT_Y })
export const inPort = (n: GNode): Pt => ({ x: n.x, y: n.y + PORT_Y })

function bezier(a: Pt, b: Pt) {
  const dx = Math.max(50, Math.abs(b.x - a.x) * 0.45)
  return { a, c1: { x: a.x + dx, y: a.y }, c2: { x: b.x - dx, y: b.y }, b }
}

function bezierAt(c: ReturnType<typeof bezier>, t: number): Pt {
  const u = 1 - t
  const k0 = u * u * u
  const k1 = 3 * u * u * t
  const k2 = 3 * u * t * t
  const k3 = t * t * t
  return {
    x: k0 * c.a.x + k1 * c.c1.x + k2 * c.c2.x + k3 * c.b.x,
    y: k0 * c.a.y + k1 * c.c1.y + k2 * c.c2.y + k3 * c.b.y,
  }
}

function pathOf(a: Pt, b: Pt) {
  const c = bezier(a, b)
  return `M ${c.a.x} ${c.a.y} C ${c.c1.x} ${c.c1.y}, ${c.c2.x} ${c.c2.y}, ${c.b.x} ${c.b.y}`
}

/** Screen px ↔ world px (the world origin sits at the screen centre). */
function toWorld(sx: number, sy: number): Pt {
  const { view } = useGraph.getState()
  return {
    x: (sx - window.innerWidth / 2 - view.x) / view.zoom,
    y: (sy - window.innerHeight / 2 - view.y) / view.zoom,
  }
}
function toScreen(p: Pt): Pt {
  const { view } = useGraph.getState()
  return { x: window.innerWidth / 2 + view.x + p.x * view.zoom, y: window.innerHeight / 2 + view.y + p.y * view.zoom }
}

function Wire({ link }: { link: GLink }) {
  const from = useGraph((s) => s.nodes.find((n) => n.id === link.from))
  const to = useGraph((s) => s.nodes.find((n) => n.id === link.to))
  if (!from || !to) return null
  const d = pathOf(outPort(from), inPort(to))
  return (
    <g className="gwire" data-wire={link.id}>
      <path className="gwire-glow" d={d} />
      <path className="gwire-line" d={d} />
      {Array.from({ length: PULSES }, (_, i) => (
        <circle key={i} className="gwire-pulse" r="3.2" data-pulse={`${link.id}:${i}`} />
      ))}
      {/* Wide invisible stroke: easy to grab with a hand. */}
      <path className="gwire-hit" d={d} data-link={link.id} />
    </g>
  )
}

// ─── Reactor frame ────────────────────────────────────────────────────────

const PAD = 16
const ARC_SPAN = 56

/** Ring geometry for a frame of radius `ring`: SVG paths for the ticks and the two gauges. */
function frameGeometry(ring: number) {
  const C = ring + PAD
  /** Point on the frame ring at angle a (degrees, clockwise from +x, SVG coordinates). */
  const at = (a: number, r = ring) => ({
    x: C + r * Math.cos((a * Math.PI) / 180),
    y: C + r * Math.sin((a * Math.PI) / 180),
  })
  // Gauge arcs grow from the bottom up: Force on the left, Color on the right.
  const arc = (side: 'left' | 'right') => {
    const p0 = at(side === 'left' ? 180 - ARC_SPAN : ARC_SPAN)
    const p1 = at(side === 'left' ? 180 + ARC_SPAN : -ARC_SPAN)
    const sweep = side === 'left' ? 1 : 0
    return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${ring} ${ring} 0 0 ${sweep} ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`
  }
  let ticks = ''
  for (let i = 0; i < 72; i++) {
    const p0 = at(i * 5, ring + 5)
    const p1 = at(i * 5, ring + (i % 6 === 0 ? 11 : 8))
    ticks += `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}L${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`
  }
  return { C, size: C * 2, ticks, left: arc('left'), right: arc('right') }
}

const reactorRefs: {
  root?: HTMLDivElement | null
  force?: SVGPathElement | null
  color?: SVGPathElement | null
  forceText?: HTMLSpanElement | null
  colorText?: HTMLSpanElement | null
} = {}

/** The frame the particle reactor glows in, with a gauge for each of its two inputs. */
function ReactorFrame() {
  const t = useT()
  const layout = useGraph((st) => st.layout)
  const { reactor } = layoutOf(layout)
  const g = useMemo(() => frameGeometry(reactor.ring), [reactor.ring])
  const { C, size: SIZE } = g
  const RING = reactor.ring
  return (
    <div
      ref={(el) => {
        reactorRefs.root = el
      }}
      className="reactor"
      style={{ transform: `translate(${reactor.x - C}px, ${reactor.y - C}px)`, width: SIZE, height: SIZE }}
      aria-hidden="true"
    >
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE}>
        <circle className="reactor-ring" cx={C} cy={C} r={RING} />
        <path className="reactor-ticks" d={g.ticks} />
        <path className="reactor-track" d={g.left} />
        <path className="reactor-track" d={g.right} />
        <path
          ref={(el) => {
            reactorRefs.force = el
          }}
          className="reactor-gauge"
          data-side="force"
          d={g.left}
          pathLength={1}
        />
        <path
          ref={(el) => {
            reactorRefs.color = el
          }}
          className="reactor-gauge"
          data-side="color"
          d={g.right}
          pathLength={1}
        />
      </svg>
      <span className="reactor-side" data-side="left">
        <b>{t.nodes.force}</b>
        <span
          ref={(el) => {
            reactorRefs.forceText = el
          }}
        />
      </span>
      <span className="reactor-side" data-side="right">
        <b>{t.nodes.color}</b>
        <span
          ref={(el) => {
            reactorRefs.colorText = el
          }}
        />
      </span>
      <span className="reactor-name">{t.nodes.reactor}</span>
    </div>
  )
}

function paintReactor(hasForce: boolean) {
  const t = getT()
  const r = reactorRefs
  const c = graphOut.color
  if (r.force) r.force.style.strokeDashoffset = String(1 - graphOut.force)
  if (r.color) r.color.style.strokeDashoffset = String(1 - Math.max(0, c))
  if (r.color) r.color.style.stroke = PALETTES[graphOut.palette][0]
  if (r.forceText) {
    r.forceText.textContent = hasForce ? `${t.nodes.modes[graphOut.mode]} · ${graphOut.force.toFixed(2)}` : t.nodes.off
  }
  if (r.colorText) {
    r.colorText.textContent = c >= 0 ? `${t.nodes.palettes[graphOut.palette]} · ${c.toFixed(2)}` : t.nodes.off
  }
  if (r.root) r.root.dataset.live = String(graphOut.force > 0.02 || c > 0.02)
}

interface Drag {
  kind: 'none' | 'node' | 'wire' | 'cut' | 'pan'
  id: string
  offset: Pt
  start: number
  travel: number
  startScreen: Pt
  /**
   * Wire drags: 'out' pulls from an output (looking for an input), 'in' pulls from a free
   * input (looking for an output). `id` is the node the wire is anchored to.
   */
  dir: 'out' | 'in'
  /** Wire drags: candidate port (node id) the wire will snap to. */
  target: string | null
}

export function GraphView() {
  const nodes = useGraph((s) => s.nodes.map((n) => n.id).join(','))
  const links = useGraph((s) => s.links)
  const view = useGraph((s) => s.view)
  const layout = useGraph((s) => s.layout)
  const rootRef = useRef<HTMLDivElement>(null)
  const preview = useRef<SVGPathElement>(null)
  const previewUnder = useRef<SVGPathElement>(null)
  const previewEnd = useRef<SVGCircleElement>(null)
  const pills = useRef(new Map<string, HTMLDivElement>())
  const drag = useRef<Drag>({ kind: 'none', id: '', offset: { x: 0, y: 0 }, start: 0, travel: 0, startScreen: { x: 0, y: 0 }, dir: 'out', target: null })
  const pinchZoom = useRef(1)

  // ── Frame loop: evaluate the graph, then paint cards, pulses and the preview wire.
  useEffect(() => {
    let raf = 0
    const loop = (now: number) => {
      const time = now / 1000
      tickGraph(time)
      const { nodes, links } = useGraph.getState()
      const byId = new Map(nodes.map((n) => [n.id, n]))

      // A node is "live" when a signal actually flows through it.
      const active = new Set<string>()
      for (const l of links) {
        if ((signals.get(l.from) ?? 0) > 0.02) {
          active.add(l.from)
          active.add(l.to)
        }
      }
      paintCards(signals, history, active)
      paintReactor(nodes.some((n) => n.type === 'force'))

      const root = rootRef.current
      for (const l of links) {
        const a = byId.get(l.from)
        const b = byId.get(l.to)
        if (!a || !b) continue
        const v = signals.get(l.from) ?? 0
        const c = bezier(outPort(a), inPort(b))
        const g = root?.querySelector<SVGGElement>(`[data-wire="${l.id}"]`)
        if (g) g.dataset.live = String(v > 0.02)
        for (let i = 0; i < PULSES; i++) {
          const dot = root?.querySelector<SVGCircleElement>(`[data-pulse="${l.id}:${i}"]`)
          if (!dot) continue
          const t = (time * (0.25 + v * 0.55) + i / PULSES) % 1
          const p = bezierAt(c, t)
          dot.setAttribute('cx', p.x.toFixed(1))
          dot.setAttribute('cy', p.y.toFixed(1))
          dot.style.opacity = String(Math.min(1, v * 1.4) * Math.sin(t * Math.PI))
        }
        const pill = pills.current.get(l.id)
        if (pill) {
          const m = bezierAt(c, 0.5)
          pill.style.transform = `translate(${m.x}px, ${m.y}px) translate(-50%, -50%)`
          pill.textContent = v.toFixed(2)
        }
      }

      // Wire being pulled: from its anchored port to the cursor (or the port it will snap to).
      const d = drag.current
      if (preview.current) {
        const anchor = d.kind === 'wire' ? byId.get(d.id) : undefined
        if (anchor) {
          const tgt = d.target ? byId.get(d.target) : undefined
          const cursor = toWorld(pointer.x * window.innerWidth, pointer.y * window.innerHeight)
          const end = tgt ? (d.dir === 'out' ? inPort(tgt) : outPort(tgt)) : cursor
          const path = d.dir === 'out' ? pathOf(outPort(anchor), end) : pathOf(end, inPort(anchor))
          preview.current.setAttribute('d', path)
          previewUnder.current?.setAttribute('d', path)
          previewEnd.current?.setAttribute('cx', end.x.toFixed(1))
          previewEnd.current?.setAttribute('cy', end.y.toFixed(1))
          root?.setAttribute('data-wiring', tgt ? 'target' : 'free')
        } else {
          root?.removeAttribute('data-wiring')
        }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      graphOut.force = 0
      graphOut.color = -1
    }
  }, [])

  /** Can node `n` be the other end of a wire anchored at `anchorId` (direction `dir`)? */
  const canPair = (n: GNode, anchorId: string, dir: Drag['dir'], links: GLink[]) => {
    if (n.id === anchorId) return false
    if (dir === 'out') return NODE_TYPES[n.type].input && !createsCycle(links, anchorId, n.id)
    return NODE_TYPES[n.type].output && !createsCycle(links, n.id, anchorId)
  }

  const portSelector = (dir: Drag['dir'], id: string) =>
    dir === 'out' ? `[data-port-in="${id}"]` : `[data-port-out="${id}"]`

  /** Nearest port (screen distance) that can take the wire being pulled. */
  const findTarget = (anchorId: string, dir: Drag['dir']): string | null => {
    const sx = pointer.x * window.innerWidth
    const sy = pointer.y * window.innerHeight
    const { nodes, links } = useGraph.getState()
    let best: string | null = null
    let bestD = SNAP_PX
    for (const n of nodes) {
      if (!canPair(n, anchorId, dir, links)) continue
      const p = toScreen(dir === 'out' ? inPort(n) : outPort(n))
      const dd = Math.hypot(p.x - sx, p.y - sy)
      if (dd < bestD) {
        best = n.id
        bestD = dd
      }
    }
    return best
  }

  /** While a wire is pulled, every port that could take it is marked. */
  const markValid = (anchorId: string | null, dir: Drag['dir'] = 'out') => {
    const root = rootRef.current
    if (!root) return
    root.querySelectorAll('.gport[data-valid]').forEach((el) => el.removeAttribute('data-valid'))
    if (!anchorId) {
      root.removeAttribute('data-wiring-dir')
      return
    }
    root.setAttribute('data-wiring-dir', dir)
    const { nodes, links } = useGraph.getState()
    for (const n of nodes) {
      if (canPair(n, anchorId, dir, links)) root.querySelector(portSelector(dir, n.id))?.setAttribute('data-valid', '')
    }
  }

  const setCandidate = (id: string | null, dir: Drag['dir'] = 'out') => {
    rootRef.current?.querySelectorAll('.gport[data-candidate]').forEach((el) => el.removeAttribute('data-candidate'))
    if (id) rootRef.current?.querySelector(portSelector(dir, id))?.setAttribute('data-candidate', '')
  }

  useGrab({
    start: () => {
      const sx = pointer.x * window.innerWidth
      const sy = pointer.y * window.innerHeight
      // A hand that locked onto a port reports it directly: the drawn cursor may sit a
      // few px off the port's dot, so a hit test alone could miss it.
      const el = (pointer.pressTarget?.isConnected ? pointer.pressTarget : null) ?? document.elementFromPoint(sx, sy)
      pointer.pressTarget = null
      const st = useGraph.getState()
      const base = {
        offset: { x: 0, y: 0 },
        start: performance.now(),
        travel: 0,
        startScreen: { x: sx, y: sy },
        dir: 'out' as const,
        target: null,
      }
      const outId = el?.closest<HTMLElement>('[data-port-out]')?.dataset.portOut
      const inId = el?.closest<HTMLElement>('[data-port-in]')?.dataset.portIn
      const linkId = el?.closest<SVGElement>('[data-link]')?.dataset.link
      const nodeEl = el?.closest<HTMLElement>('[data-node]')

      if (outId) {
        drag.current = { ...base, kind: 'wire', id: outId }
        markValid(outId)
      } else if (inId) {
        const l = st.links.find((x) => x.to === inId)
        if (l) {
          // Grabbing a wired input picks the wire up again from its source.
          st.removeLink(l.id)
          drag.current = { ...base, kind: 'wire', id: l.from }
          markValid(l.from)
        } else {
          // A free input: pull a wire backwards, toward some node's output.
          drag.current = { ...base, kind: 'wire', id: inId, dir: 'in' }
          markValid(inId, 'in')
        }
      } else if (linkId) {
        drag.current = { ...base, kind: 'cut', id: linkId }
      } else if (nodeEl && !el?.closest('.gnode-params')) {
        const n = st.nodes.find((x) => x.id === nodeEl.dataset.node)
        if (!n) return
        const w = toWorld(sx, sy)
        drag.current = { ...base, kind: 'node', id: n.id, offset: { x: w.x - n.x, y: w.y - n.y } }
      } else if (!nodeEl) {
        drag.current = { ...base, kind: 'pan', id: '' }
      } else {
        drag.current = { ...base, kind: 'none', id: '' }
      }
    },
    move: (e) => {
      const d = drag.current
      const dxPx = e.dx * window.innerWidth
      const dyPx = e.dy * window.innerHeight
      d.travel += Math.hypot(dxPx, dyPx)
      if (twoHand.active) return
      const st = useGraph.getState()
      if (d.kind === 'node') {
        const w = toWorld(pointer.x * window.innerWidth, pointer.y * window.innerHeight)
        st.moveNode(d.id, w.x - d.offset.x, w.y - d.offset.y)
      } else if (d.kind === 'wire') {
        const tgt = findTarget(d.id, d.dir)
        if (tgt !== d.target) {
          d.target = tgt
          setCandidate(tgt, d.dir)
        }
      } else if (d.kind === 'cut') {
        if (d.travel > CUT_PX) {
          st.removeLink(d.id)
          d.kind = 'none'
        }
      } else if (d.kind === 'pan') {
        st.setView({ x: st.view.x + dxPx, y: st.view.y + dyPx })
      }
    },
    end: () => {
      const d = drag.current
      if (d.kind === 'wire' && d.target) {
        if (d.dir === 'out') useGraph.getState().connect(d.id, d.target)
        else useGraph.getState().connect(d.target, d.id)
      }
      if (d.kind === 'node') {
        const hand = pointer.source === 'hand'
        const moved = hand
          ? Math.hypot(pointer.x * window.innerWidth - d.startScreen.x, pointer.y * window.innerHeight - d.startScreen.y)
          : d.travel
        const quick = performance.now() - d.start < (hand ? HAND_TAP_MS : TAP_MS)
        if (quick && moved < (hand ? HAND_TAP_PX : TAP_PX)) useGraph.getState().toggleOpen(d.id)
      }
      setCandidate(null)
      markValid(null)
      drag.current = { ...d, kind: 'none', target: null }
    },
    cancel: () => {
      setCandidate(null)
      markValid(null)
      drag.current = { ...drag.current, kind: 'none', target: null }
    },
  })

  // Fit the graph to the free space on entry and whenever the window changes size.
  useEffect(() => {
    const fit = useGraph.getState().fitToViewport
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  // Zoom around the screen centre: wheel, or two hands.
  useEffect(() => {
    const zoomTo = (z: number) => {
      const { view, setView } = useGraph.getState()
      const nz = clamp(z, ZOOM.min, ZOOM.max)
      setView({ zoom: nz, x: (view.x * nz) / view.zoom, y: (view.y * nz) / view.zoom })
    }
    return onGesture((g) => {
      if (g.type === 'alt') {
        // Thumb to middle finger over a node: open or close its settings.
        if (drag.current.kind !== 'none') return
        const el = document.elementFromPoint(g.x * window.innerWidth, g.y * window.innerHeight)
        const id = el?.closest<HTMLElement>('[data-node]')?.dataset.node
        if (id) useGraph.getState().toggleOpen(id)
      } else if (g.type === 'wheel') zoomTo(useGraph.getState().view.zoom * Math.exp(-g.delta * 0.0012))
      else if (g.phase === 'start') pinchZoom.current = useGraph.getState().view.zoom
      else if (g.phase === 'move') zoomTo(pinchZoom.current * Math.pow(g.scale, 0.85))
    })
  }, [])

  const grid = 26 * view.zoom
  return (
    <div
      ref={rootRef}
      className="graph"
      data-layout={layout}
      style={
        {
          backgroundSize: `${grid}px ${grid}px`,
          backgroundPosition: `calc(50% + ${view.x}px) calc(50% + ${view.y}px)`,
        } as CSSProperties
      }
    >
      <div className="graph-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
        <ReactorFrame />
        <svg className="graph-wires" width="1" height="1" aria-hidden="true">
          {links.map((l) => (
            <Wire key={l.id} link={l} />
          ))}
          <g className="gwire-preview">
            <path ref={previewUnder} className="gwire-preview-under" />
            <path ref={preview} className="gwire-preview-line" />
            <circle ref={previewEnd} className="gwire-preview-end" r="4.5" />
          </g>
        </svg>
        {links.map((l) => (
          <div
            key={l.id}
            className="gwire-pill"
            ref={(el) => {
              if (el) pills.current.set(l.id, el)
              else pills.current.delete(l.id)
            }}
          />
        ))}
        {nodes.split(',').filter(Boolean).map((id) => (
          <NodeCard key={id} id={id} />
        ))}
      </div>
    </div>
  )
}
