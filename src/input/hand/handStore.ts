import { create } from 'zustand'

export type TrackerStatus = 'idle' | 'loading' | 'running' | 'error'

export interface Landmark {
  x: number
  y: number
  z: number
}

interface HandState {
  tracker: TrackerStatus
  /** A hand is currently in frame. */
  visible: boolean
  /** Thumb and index are pinched together. */
  pinching: boolean
  /** Pinched but not acting (came back pinched, or pinched on empty space): must open first. */
  disarmed: boolean
  /** Thumb is on the middle finger (secondary tap). */
  alt: boolean
}

/** Low-frequency hand state for React (badges, cursor style). */
export const useHand = create<HandState>(() => ({
  tracker: 'idle',
  visible: false,
  pinching: false,
  disarmed: false,
  alt: false,
}))

export function setHand(patch: Partial<HandState>) {
  const s = useHand.getState()
  for (const k in patch) {
    const key = k as keyof HandState
    if (s[key] !== patch[key]) {
      useHand.setState(patch)
      return
    }
  }
}

/** Latest landmarks for the preview overlay. Mutable, read in requestAnimationFrame. */
export const handFrame = {
  landmarks: null as Landmark[] | null,
  /** Cursor anchor in camera-image coordinates (not mirrored). */
  anchor: null as { x: number; y: number } | null,
  version: 0,
}

/**
 * Active zone: the part of the camera frame (mirrored, 0..1) that maps onto the whole
 * screen. Large enough that the screen edges are reached while the whole hand is still
 * well inside the frame (tracking stays solid), small enough that no corner is a stretch.
 */
export const ACTIVE_ZONE = { x0: 0.2, x1: 0.8, y0: 0.16, y1: 0.72 }
