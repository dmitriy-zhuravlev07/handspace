import { create } from 'zustand'

/**
 * One abstract pointer shared by every input source (mouse now, hand later).
 * Scenes never look at the source: they only receive grab events.
 */

export type PointerSource = 'mouse' | 'hand'
export type PointerPhase = 'idle' | 'hover' | 'grab'
export type GrabEventType = 'start' | 'move' | 'end' | 'cancel'

export interface GrabEvent {
  type: GrabEventType
  /** Screen position, 0..1, origin top-left. */
  x: number
  y: number
  /** Delta since the previous event, in screen fractions. */
  dx: number
  dy: number
}

/**
 * Mutable per-frame state. Read it inside requestAnimationFrame / useFrame.
 * Do not use it for React rendering: use `usePointerUi` for that.
 */
export const pointer = {
  x: 0.5,
  y: 0.5,
  /** A position is known (mouse inside the window, hand in frame). */
  present: false,
  /** Hovering the 3D scene rather than an interface element. */
  overScene: false,
  phase: 'idle' as PointerPhase,
  source: 'mouse' as PointerSource,
  /** 0..1, how close the fingers are to a pinch. Always 0 for the mouse. */
  pinch: 0,
  /** A tracked hand owns the pointer; mouse input is ignored until it leaves. */
  handLock: false,
  /**
   * The element a grab started on, when the input knows it better than a hit test at
   * (x, y) would (a hand locked onto a port by the magnet). Scenes read and clear it.
   */
  pressTarget: null as Element | null,
}

interface PointerUi {
  phase: PointerPhase
  present: boolean
  overScene: boolean
  source: PointerSource
}

/** Low-frequency snapshot for React components (cursor style, telemetry). */
export const usePointerUi = create<PointerUi>(() => ({
  phase: 'idle',
  present: false,
  overScene: false,
  source: 'mouse',
}))

function syncUi() {
  const s = usePointerUi.getState()
  if (
    s.phase !== pointer.phase ||
    s.present !== pointer.present ||
    s.overScene !== pointer.overScene ||
    s.source !== pointer.source
  ) {
    usePointerUi.setState({
      phase: pointer.phase,
      present: pointer.present,
      overScene: pointer.overScene,
      source: pointer.source,
    })
  }
}

type Listener = (e: GrabEvent) => void
const listeners = new Set<Listener>()

export function onGrab(fn: Listener): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

function emit(type: GrabEventType, dx = 0, dy = 0) {
  const e: GrabEvent = { type, x: pointer.x, y: pointer.y, dx, dy }
  listeners.forEach((l) => l(e))
}

/** Input adapters drive the pointer only through these calls. */
export const pointerInput = {
  move(x: number, y: number, source: PointerSource, overScene: boolean) {
    const dx = x - pointer.x
    const dy = y - pointer.y
    pointer.x = x
    pointer.y = y
    pointer.source = source
    pointer.present = true
    if (pointer.phase === 'grab') {
      // While grabbing, the target stays the scene even over UI.
      emit('move', dx, dy)
    } else {
      pointer.overScene = overScene
      pointer.phase = overScene ? 'hover' : 'idle'
    }
    syncUi()
  },

  /** Starts a scene grab. Returns false if the pointer is not over the scene. */
  down(): boolean {
    if (!pointer.present || !pointer.overScene || pointer.phase === 'grab') return false
    pointer.phase = 'grab'
    emit('start')
    syncUi()
    return true
  },

  /** Normal release: the action completes. */
  up() {
    if (pointer.phase !== 'grab') return
    pointer.phase = pointer.overScene ? 'hover' : 'idle'
    emit('end')
    syncUi()
  },

  /** Interrupted release (hand lost, window blur): the action is abandoned. */
  cancel() {
    if (pointer.phase !== 'grab') return
    pointer.phase = pointer.overScene ? 'hover' : 'idle'
    emit('cancel')
    syncUi()
  },

  /** The pointer has no known position any more. */
  leave() {
    if (pointer.phase === 'grab') {
      pointer.phase = 'idle'
      emit('cancel')
    }
    pointer.present = false
    pointer.overScene = false
    pointer.phase = 'idle'
    syncUi()
  },
}

/** Pointer in normalized device coordinates (-1..1, y up). */
export function pointerNdc(): [number, number] {
  return [pointer.x * 2 - 1, -(pointer.y * 2 - 1)]
}

// ─── Gestures beyond grab: zoom by wheel or by two hands ───────────────────

export type Gesture =
  /** Two hands pinching: `scale` is the distance between them relative to the start. */
  | { type: 'pinch2'; phase: 'start' | 'move' | 'end'; scale: number }
  /** Mouse wheel / trackpad over the scene, in pixels (positive = away from the user). */
  | { type: 'wheel'; delta: number }
  /** Hand only: thumb touched the middle finger (a secondary "tap"). x/y: screen fractions where the cursor was as the fingers began to close. */
  | { type: 'alt'; x: number; y: number }

const gestureListeners = new Set<(g: Gesture) => void>()

export function onGesture(fn: (g: Gesture) => void): () => void {
  gestureListeners.add(fn)
  return () => {
    gestureListeners.delete(fn)
  }
}

export function emitGesture(g: Gesture) {
  gestureListeners.forEach((l) => l(g))
}

/** The second tracked hand (only in scenes that ask for two). Screen fractions. */
export const secondPointer = {
  present: false,
  x: 0.5,
  y: 0.5,
  pinched: false,
  pinch: 0,
}

/** True while both hands pinch: scenes should treat it as zoom, not as a drag. */
export const twoHand = { active: false }
