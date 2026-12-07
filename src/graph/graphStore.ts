import { create } from 'zustand'
import { NODE_TYPES, defaultParams, type NodeType } from './nodeTypes'

export interface GNode {
  id: string
  type: NodeType
  /** World position of the card's top-left corner, px. */
  x: number
  y: number
  params: Record<string, number>
  open: boolean
}

/** One wire: from a node's output to another node's (single) input. */
export interface GLink {
  id: string
  from: string
  to: string
}

export interface GraphView {
  x: number
  y: number
  zoom: number
}

export type TemplateId = 'heartbeat' | 'handstorm' | 'tide'
export const TEMPLATES: TemplateId[] = ['heartbeat', 'handstorm', 'tide']
export const MAX_NODES = 12

/**
 * World layouts. Nodes sit in a grid of "slots": a column per stage (source → modifier
 * → output) and two lanes. On upright phones the stages run top→bottom. On short
 * landscape screens the reactor sits beside the graph to leave room for larger cards.
 */
export interface Layout {
  /** World position of slot (stage, lane): continuous, so in-between positions map too. */
  at: (stage: number, lane: number) => Pt
  /** Inverse of `at`. */
  slotOf: (x: number, y: number) => { stage: number; lane: number }
  /** Reactor centre and radii (particles, frame ring), world px. */
  reactor: { x: number; y: number; r: number; ring: number }
  /** World-space box that fitView keeps on screen (cards, reactor and its labels). */
  box: { x0: number; x1: number; y0: number; y1: number }
}
type Pt = { x: number; y: number }

const WIDE: Layout = {
  at: (stage, lane) => ({ x: -370 + stage * 270, y: -330 + lane * 160 }),
  slotOf: (x, y) => ({ stage: (x + 370) / 270, lane: (y + 330) / 160 }),
  reactor: { x: 0, y: 130, r: 96, ring: 136 },
  box: { x0: -385, x1: 385, y0: -345, y1: 300 },
}

const TALL: Layout = {
  at: (stage, lane) => ({ x: -225 + lane * 250, y: -560 + stage * 170 }),
  slotOf: (x, y) => ({ stage: (y + 560) / 170, lane: (x + 225) / 250 }),
  reactor: { x: 0, y: 64, r: 84, ring: 120 },
  box: { x0: -245, x1: 245, y0: -575, y1: 220 },
}

const LANDSCAPE: Layout = {
  at: (stage, lane) => ({ x: -525 + stage * 238, y: -135 + lane * 145 }),
  slotOf: (x, y) => ({ stage: (x + 525) / 238, lane: (y + 135) / 145 }),
  reactor: { x: 340, y: 0, r: 64, ring: 92 },
  box: { x0: -545, x1: 560, y0: -150, y1: 140 },
}

type LayoutName = 'wide' | 'tall' | 'landscape'
const LAYOUTS: Record<LayoutName, Layout> = { wide: WIDE, tall: TALL, landscape: LANDSCAPE }

function viewportLayout(): LayoutName {
  if (typeof window === 'undefined') return 'wide'
  const { innerWidth: width, innerHeight: height } = window
  if (width <= 640 && height > width) return 'tall'
  if (width <= 900 && height < 550 && width > height) return 'landscape'
  return 'wide'
}

export const layoutOf = (name: LayoutName) => LAYOUTS[name]
/** The layout the graph currently uses (read outside React, e.g. per frame). */
export const currentLayout = () => layoutOf(useGraph.getState().layout)

let seq = 0
const uid = (p: string) => `${p}${++seq}`

interface Slot {
  type: NodeType
  stage: number
  lane: number
  params?: Record<string, number>
}

/** Starter graphs as slots: sources in stage 0, modifiers in 1, outputs in 2. */
const TEMPLATE_SLOTS: Record<TemplateId, { slots: Slot[]; links: [number, number][] }> = {
  heartbeat: {
    slots: [
      { type: 'pulse', stage: 0, lane: 0 },
      { type: 'gain', stage: 1, lane: 0 },
      { type: 'force', stage: 2, lane: 0, params: { mode: 0 } },
      { type: 'wave', stage: 0, lane: 1 },
      { type: 'color', stage: 2, lane: 1 },
    ],
    links: [
      [0, 1],
      [1, 2],
      [3, 4],
    ],
  },
  handstorm: {
    slots: [
      { type: 'noise', stage: 0, lane: 0 },
      { type: 'force', stage: 2, lane: 0, params: { mode: 2 } },
      { type: 'invert', stage: 1, lane: 1 },
      { type: 'color', stage: 2, lane: 1, params: { palette: 1 } },
    ],
    links: [
      [0, 1],
      [0, 2],
      [2, 3],
    ],
  },
  tide: {
    slots: [
      { type: 'wave', stage: 0, lane: 0, params: { freq: 0.2 } },
      { type: 'force', stage: 2, lane: 0, params: { mode: 1 } },
      { type: 'pulse', stage: 0, lane: 1, params: { bpm: 48 } },
      { type: 'color', stage: 2, lane: 1, params: { palette: 2 } },
    ],
    links: [
      [0, 1],
      [2, 3],
    ],
  },
}

function build(t: TemplateId, name: LayoutName): { nodes: GNode[]; links: GLink[] } {
  const layout = layoutOf(name)
  const spec = TEMPLATE_SLOTS[t]
  const nodes = spec.slots.map((s) => {
    const p = layout.at(s.stage, s.lane)
    return { id: uid('n'), type: s.type, x: p.x, y: p.y, params: { ...defaultParams(s.type), ...s.params }, open: false }
  })
  const links = spec.links.map(([a, b]) => ({ id: uid('l'), from: nodes[a].id, to: nodes[b].id }))
  return { nodes, links }
}

/**
 * A view that centres the graph in the free space left by the interface (left column,
 * settings panel or bottom sheet, tab bar), scaled down so the whole graph is visible.
 */
function fitView(layout: LayoutName): GraphView {
  if (typeof window === 'undefined') return { x: 0, y: 0, zoom: 1 }
  const W = window.innerWidth
  const H = window.innerHeight
  const rect = (sel: string) => {
    const r = document.querySelector(sel)?.getBoundingClientRect()
    return r && r.width ? r : null
  }
  const stack = rect('.left-stack')
  const panel = rect('.panel')
  const tabs = rect('.tabs')
  let left: number, right: number, top: number, bottom: number
  if (W > 900) {
    // Between the left column (guide + camera) and the panel, below the tabs.
    left = (stack ? stack.right : 24 + 340) + 16
    right = (panel ? panel.left : W - 24 - 296) - 16
    top = 96
    bottom = H - 20
  } else {
    // Small screens: full width, between the tab bar and whatever sits at the bottom.
    left = 12
    right = W - 12
    top = (tabs ? tabs.bottom : 64) + 14
    // Fit above the collapsed bottom sheet (~70px), whether or not it is open right now.
    bottom = H - 8 - 70 - 14
  }
  const { box } = layoutOf(layout)
  const fit = Math.min((right - left) / (box.x1 - box.x0), (bottom - top) / (box.y1 - box.y0))
  const zoom = Math.min(1, Math.max(0.4, fit))
  return {
    x: (left + right) / 2 - W / 2 - ((box.x0 + box.x1) / 2) * zoom,
    y: (top + bottom) / 2 - H / 2 - ((box.y0 + box.y1) / 2) * zoom,
    zoom,
  }
}

interface GraphState {
  nodes: GNode[]
  links: GLink[]
  view: GraphView
  template: TemplateId
  loadTemplate: (t: TemplateId) => void
  addNode: (type: NodeType) => void
  removeNode: (id: string) => void
  moveNode: (id: string, x: number, y: number) => void
  toggleOpen: (id: string) => void
  setParam: (id: string, key: string, value: number) => void
  connect: (from: string, to: string) => boolean
  removeLink: (id: string) => void
  setView: (v: Partial<GraphView>) => void
  layout: LayoutName
  /** Fit the viewport, carrying every node to the matching slot when the layout changes. */
  fitToViewport: () => void
}

/** Would linking from → to close a loop? (walk downstream from `to`) */
export function createsCycle(links: GLink[], from: string, to: string): boolean {
  const stack = [to]
  const seen = new Set<string>()
  while (stack.length) {
    const n = stack.pop()!
    if (n === from) return true
    if (seen.has(n)) continue
    seen.add(n)
    for (const l of links) if (l.from === n) stack.push(l.to)
  }
  return false
}

const initialLayout = viewportLayout()

export const useGraph = create<GraphState>((set, get) => ({
  ...build('heartbeat', initialLayout),
  view: fitView(initialLayout),
  template: 'heartbeat',
  layout: initialLayout,

  loadTemplate: (template) => set((s) => ({ ...build(template, s.layout), template, view: fitView(s.layout) })),

  fitToViewport: () =>
    set((s) => {
      const layout = viewportLayout()
      const view = fitView(layout)
      if (s.layout === layout) return { view }
      const from = layoutOf(s.layout)
      const to = layoutOf(layout)
      const nodes = s.nodes.map((n) => {
        const slot = from.slotOf(n.x, n.y)
        return { ...n, ...to.at(slot.stage, slot.lane) }
      })
      return { layout, nodes, view }
    }),

  addNode: (type) =>
    set((s) => {
      if (s.nodes.length >= MAX_NODES) return s
      // Drop new nodes in the middle stage between the two lanes, nudged so they don't stack.
      const k = s.nodes.length
      const p = layoutOf(s.layout).at(1, 0.5)
      const n: GNode = {
        id: uid('n'),
        type,
        x: p.x + (k % 3) * 24,
        y: p.y + (k % 4) * 20,
        params: defaultParams(type),
        open: false,
      }
      return { nodes: [...s.nodes, n] }
    }),

  removeNode: (id) =>
    set((s) => ({
      nodes: s.nodes.filter((n) => n.id !== id),
      links: s.links.filter((l) => l.from !== id && l.to !== id),
    })),

  moveNode: (id, x, y) => set((s) => ({ nodes: s.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)) })),

  toggleOpen: (id) => set((s) => ({ nodes: s.nodes.map((n) => (n.id === id ? { ...n, open: !n.open } : n)) })),

  setParam: (id, key, value) =>
    set((s) => ({ nodes: s.nodes.map((n) => (n.id === id ? { ...n, params: { ...n.params, [key]: value } } : n)) })),

  connect: (from, to) => {
    const { nodes, links } = get()
    const a = nodes.find((n) => n.id === from)
    const b = nodes.find((n) => n.id === to)
    if (!a || !b || a === b || !NODE_TYPES[a.type].output || !NODE_TYPES[b.type].input) return false
    if (createsCycle(links, from, to)) return false
    // Each input takes one wire: a new one replaces the old.
    set({ links: [...links.filter((l) => l.to !== to), { id: uid('l'), from, to }] })
    return true
  },

  removeLink: (id) => set((s) => ({ links: s.links.filter((l) => l.id !== id) })),

  setView: (v) => set((s) => ({ view: { ...s.view, ...v } })),
}))
