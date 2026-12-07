import { useGraph, type GNode } from './graphStore'

/**
 * Evaluates the graph once per frame. Every node holds one value in 0..1; the result
 * is written to mutable maps (no React) that the node cards, wires and the reactor read.
 */

const HISTORY = 48

/** Current value per node id. */
export const signals = new Map<string, number>()
/** Recent values per node id, oldest first (for the little oscilloscopes). */
export const history = new Map<string, number[]>()

/** What the reactor consumes. */
export const graphOut = {
  /** Strength of the strongest Force node, 0..1. */
  force: 0,
  /** Mode of that node: 0 attract, 1 repel, 2 swirl. */
  mode: 0,
  /** Signal into the Color node(s), 0..1; -1 when no Color node is wired. */
  color: -1,
  palette: 0,
}

/** Repeatable pseudo-random value in 0..1 for an integer lattice point. */
function hash(i: number, seed: number) {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453
  return x - Math.floor(x)
}

/** Smooth 1D value noise: random levels joined by eased slopes. */
function valueNoise(t: number, seed: number) {
  const i = Math.floor(t)
  const f = t - i
  const e = f * f * (3 - 2 * f)
  return hash(i, seed) + (hash(i + 1, seed) - hash(i, seed)) * e
}

/** A stable per-node seed, so two Noise nodes drift differently. */
function seedOf(id: string) {
  let h = 0
  for (let k = 0; k < id.length; k++) h = (h * 31 + id.charCodeAt(k)) % 997
  return h + 1
}
let frame = 0

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export function tickGraph(timeSec: number) {
  const { nodes, links } = useGraph.getState()
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const inputOf = new Map(links.map((l) => [l.to, l.from]))
  const memo = new Map<string, number>()


  const evaluate = (n: GNode, depth = 0): number => {
    const cached = memo.get(n.id)
    if (cached !== undefined) return cached
    if (depth > 32) return 0 // cycles are prevented on connect; this is just a guard
    const srcId = inputOf.get(n.id)
    const src = srcId ? byId.get(srcId) : undefined
    const input = src ? evaluate(src, depth + 1) : 0
    let v = 0
    switch (n.type) {
      case 'noise': {
        // Two octaves: a slow wander with a little faster texture on top.
        const t = timeSec * (n.params.rate ?? 0.6)
        const seed = seedOf(n.id)
        v = clamp01(valueNoise(t, seed) * 0.78 + valueNoise(t * 2.7, seed + 17) * 0.22)
        break
      }
      case 'pulse': {
        const phase = (timeSec * (n.params.bpm ?? 72)) / 60
        v = Math.exp(-(phase - Math.floor(phase)) * 5.5)
        break
      }
      case 'wave':
        v = 0.5 + 0.5 * Math.sin(timeSec * Math.PI * 2 * (n.params.freq ?? 0.35))
        break
      case 'gain':
        v = clamp01(input * (n.params.gain ?? 1))
        break
      case 'invert':
        v = src ? 1 - input : 0
        break
      case 'force':
      case 'color':
        v = input
        break
    }
    memo.set(n.id, v)
    return v
  }

  let force = 0
  let mode = 0
  let color = -1
  let palette = 0
  for (const n of nodes) {
    const v = evaluate(n)
    signals.set(n.id, v)
    if (n.type === 'force' && inputOf.has(n.id) && v >= force) {
      force = v
      mode = n.params.mode ?? 0
    }
    if (n.type === 'color' && inputOf.has(n.id) && v >= color) {
      color = v
      palette = n.params.palette ?? 0
    }
  }
  graphOut.force = force
  graphOut.mode = mode
  graphOut.color = color
  graphOut.palette = palette

  // History every other frame keeps the scopes readable at 60 fps.
  if (frame++ % 2 === 0) {
    for (const n of nodes) {
      let h = history.get(n.id)
      if (!h) history.set(n.id, (h = []))
      h.push(signals.get(n.id) ?? 0)
      if (h.length > HISTORY) h.shift()
    }
  }
  // Forget removed nodes.
  for (const id of signals.keys()) if (!byId.has(id)) {
    signals.delete(id)
    history.delete(id)
  }
}
