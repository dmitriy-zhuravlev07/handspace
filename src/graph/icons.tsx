import type { ReactNode } from 'react'
import type { NodeType } from './nodeTypes'

const s = { stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

/** Line icons for the node cards, 20×20, in the HUD style. */
export const NODE_ICONS: Record<NodeType, ReactNode> = {
  noise: <path {...s} d="M2 12.5 4.5 9l2 4.5L9 5l2.5 7.5 2-4 1.8 3L18 8" />,
  pulse: <path {...s} d="M2 10h3.5l2-4.5 3 9 2.2-6.5 1.3 2H18" />,
  wave: <path {...s} d="M2 10c2-6 4-6 6 0s4 6 6 0 3-4 4-2" />,
  gain: (
    <>
      <path {...s} d="M3 16 16 4" />
      <path {...s} d="M10.5 4H16v5.5" />
      <path {...s} d="M3 11v5h5" opacity="0.5" />
    </>
  ),
  invert: (
    <>
      <path {...s} d="M4 7h11l-3-3M16 13H5l3 3" />
    </>
  ),
  force: (
    <>
      <circle cx="10" cy="10" r="2.2" fill="currentColor" />
      <circle {...s} cx="10" cy="10" r="5.5" opacity="0.7" />
      <circle {...s} cx="10" cy="10" r="8.3" opacity="0.35" />
    </>
  ),
  color: (
    <>
      <circle {...s} cx="7.5" cy="8" r="4.5" />
      <circle {...s} cx="12.5" cy="8" r="4.5" opacity="0.7" />
      <circle {...s} cx="10" cy="12.5" r="4.5" opacity="0.45" />
    </>
  ),
}

export const CheckIcon = () => (
  <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M2.8 6.3 5 8.4l4.2-4.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const TrashIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
