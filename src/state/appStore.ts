import { create } from 'zustand'
import { ZOOM_DEFAULT, type BodyId } from '../scenes/orbit/planets'

export type Tab = 'light' | 'field' | 'trace' | 'orbit' | 'nodes'
export type FieldMode = 'attract' | 'repel' | 'swirl'
/** A gravity node, in screen fractions (0..1) so it survives window resizes. */
export interface FieldNode {
  id: number
  x: number
  y: number
}
export const FIELD_MAX_NODES = 6
export type TraceEffect = 'glow' | 'flow' | 'fade'
export type CameraStatus = 'off' | 'requesting' | 'on' | 'denied' | 'unavailable'

export const TABS: { id: Tab; key: string }[] = [
  { id: 'light', key: '1' },
  { id: 'field', key: '2' },
  { id: 'trace', key: '3' },
  { id: 'orbit', key: '4' },
  { id: 'nodes', key: '5' },
]

export const LIGHT_DEFAULT = { azimuth: 35, elevation: 40 }
export const LIGHT_COLORS = [
  { id: 'warm', value: '#ffd2a1' },
  { id: 'white', value: '#f4f7ff' },
  { id: 'cyan', value: '#7ff3ff' },
  { id: 'rose', value: '#ff9ec7' },
] as const

export const TRACE_COLORS = [
  { id: 'cyan', value: '#5ef2ff' },
  { id: 'violet', value: '#a98bff' },
  { id: 'magenta', value: '#ff5ed2' },
  { id: 'amber', value: '#ffb35e' },
  { id: 'lime', value: '#b6ff6b' },
  { id: 'white', value: '#f2f6ff' },
] as const
export type TraceColorId = (typeof TRACE_COLORS)[number]['id']
export const TRACE_EFFECTS: TraceEffect[] = ['glow', 'flow', 'fade']

export interface ToastAction {
  label: string
  primary?: boolean
  run: () => void
}

export interface Toast {
  /** Optional short heading; `text` then reads as a one-line explanation under it. */
  title?: string
  text: string
  tone: 'warn' | 'info'
  actions?: ToastAction[]
}

interface AppState {
  tab: Tab
  setTab: (tab: Tab) => void

  lightIntensity: number
  lightColor: string
  /** Degrees, published by the Light scene for the readout. */
  lightAzimuth: number
  lightElevation: number
  lightResetToken: number

  fieldMode: FieldMode
  /** Fraction of the visible scene height. */
  fieldRadius: number
  fieldNodes: FieldNode[]
  /** Optional Field effects, each can be switched off in the panel. */
  fieldWake: boolean
  fieldShock: boolean
  fieldNodesOn: boolean

  traceStrokes: number
  traceColor: TraceColorId
  traceEffect: TraceEffect
  traceClearToken: number

  /** Body the camera orbits; null = the whole Solar System. */
  orbitFocus: BodyId | null
  /** 0 = closest, 1 = farthest, within the current view (system or focused body). */
  orbitZoom: number
  /** Time multiplier for orbital motion; 0 pauses. */
  orbitSpeed: number

  cameraStatus: CameraStatus
  cameraStream: MediaStream | null

  toast: Toast | null
  /** Plain notices fade after a few seconds; ones with actions stay longer. */
  showToast: (text: string, opts?: { title?: string; tone?: Toast['tone']; actions?: ToastAction[] }) => void
  hideToast: () => void
}

export const useApp = create<AppState>((set) => ({
  tab: 'light',
  setTab: (tab) => set({ tab }),

  lightIntensity: 1,
  lightColor: LIGHT_COLORS[0].value,
  lightAzimuth: LIGHT_DEFAULT.azimuth,
  lightElevation: LIGHT_DEFAULT.elevation,
  lightResetToken: 0,

  fieldMode: 'repel',
  fieldRadius: 0.22,
  fieldNodes: [],
  fieldWake: true,
  fieldShock: true,
  fieldNodesOn: true,

  traceStrokes: 0,
  traceColor: 'cyan',
  traceEffect: 'glow',
  traceClearToken: 0,

  orbitFocus: null,
  orbitZoom: ZOOM_DEFAULT.system,
  orbitSpeed: 1,

  cameraStatus: 'off',
  cameraStream: null,

  toast: null,
  showToast: (text, opts) =>
    set({ toast: { title: opts?.title, text, tone: opts?.tone ?? 'warn', actions: opts?.actions } }),
  hideToast: () => set({ toast: null }),
}))
