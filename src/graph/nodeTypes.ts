/**
 * Node types for the Nodes experiment. Every node carries one signal in 0..1:
 * sources make it, modifiers shape it, outputs drive the particle reactor.
 * Labels and descriptions live in the i18n dictionary.
 */
export type NodeType = 'noise' | 'pulse' | 'wave' | 'gain' | 'invert' | 'force' | 'color'
export type NodeGroup = 'source' | 'modifier' | 'output'

export type ParamDef =
  | { key: string; kind: 'range'; min: number; max: number; step: number; default: number }
  | { key: string; kind: 'choice'; options: number; default: number }

export interface NodeTypeDef {
  group: NodeGroup
  input: boolean
  output: boolean
  params: ParamDef[]
}

export const NODE_TYPES: Record<NodeType, NodeTypeDef> = {
  noise: {
    group: 'source',
    input: false,
    output: true,
    params: [{ key: 'rate', kind: 'range', min: 0.1, max: 3, step: 0.05, default: 0.6 }],
  },
  pulse: {
    group: 'source',
    input: false,
    output: true,
    params: [{ key: 'bpm', kind: 'range', min: 30, max: 180, step: 1, default: 72 }],
  },
  wave: {
    group: 'source',
    input: false,
    output: true,
    params: [{ key: 'freq', kind: 'range', min: 0.05, max: 2, step: 0.05, default: 0.35 }],
  },
  gain: {
    group: 'modifier',
    input: true,
    output: true,
    params: [{ key: 'gain', kind: 'range', min: 0, max: 3, step: 0.05, default: 1.4 }],
  },
  invert: { group: 'modifier', input: true, output: true, params: [] },
  force: {
    group: 'output',
    input: true,
    output: false,
    params: [{ key: 'mode', kind: 'choice', options: 3, default: 0 }],
  },
  color: {
    group: 'output',
    input: true,
    output: false,
    params: [{ key: 'palette', kind: 'choice', options: 3, default: 0 }],
  },
}

export const NODE_ORDER: NodeType[] = ['noise', 'pulse', 'wave', 'gain', 'invert', 'force', 'color']

/** Card geometry (world px): ports sit on the header's centre line. */
export const NODE_W = 200
export const PORT_Y = 30

/** Reactor palettes for the Color node: [cool, hot]. */
export const PALETTES: [string, string][] = [
  ['#5ef2ff', '#b592ff'],
  ['#ffb35e', '#ff4d6d'],
  ['#b9ff7a', '#5ef2ff'],
]

export function defaultParams(type: NodeType): Record<string, number> {
  return Object.fromEntries(NODE_TYPES[type].params.map((p) => [p.key, p.default]))
}
