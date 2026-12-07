import { create } from 'zustand'

/**
 * Two graphics tiers, chosen by the user (toggle in the top-right corner) and remembered.
 * When the frame rate sags on High, the app suggests Low instead of switching by itself.
 */
export type Quality = 'high' | 'low'

export const QUALITY = {
  high: {
    dpr: [1, 2] as [number, number],
    msaa: 4,
    shadowMap: 2048,
    particles: 24000,
    /** Liquid-glass refraction (SVG backdrop filter). */
    refraction: true,
  },
  low: {
    dpr: 1,
    msaa: 0,
    shadowMap: 1024,
    particles: 14000,
    refraction: false,
  },
} as const

const STORAGE_KEY = 'handspace.quality'

function initialQuality(): Quality {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'high' || saved === 'low') return saved
  } catch {
    // Storage unavailable: use the default.
  }
  return 'high'
}

export const useQuality = create<{ quality: Quality }>(() => ({ quality: initialQuality() }))

export function setQuality(quality: Quality) {
  if (useQuality.getState().quality === quality) return
  try {
    localStorage.setItem(STORAGE_KEY, quality)
  } catch {
    // Not persisted; the choice still applies for this visit.
  }
  useQuality.setState({ quality })
}

export function useQualitySettings() {
  return QUALITY[useQuality((s) => s.quality)]
}
