/**
 * The Solar System, compressed to fit a screen: real facts for the readouts, but
 * distances and sizes squeezed (sqrt-ish) so everything is visible and reachable.
 * Names and descriptions live in the i18n dictionary.
 */
export type BodyId = 'sun' | 'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune'

/** Shader branch, see planetShader.ts. */
export const Surface = { Earth: 0, Rocky: 1, Venus: 2, Mars: 3, Gas: 4, Ice: 5 } as const
export type Surface = (typeof Surface)[keyof typeof Surface]

export interface Body {
  id: BodyId
  star?: boolean
  surface: Surface
  /** Scene units. */
  radius: number
  /** Distance from the Sun, scene units (0 for the Sun). */
  orbit: number
  /** Starting angle on the orbit, radians. */
  phase: number
  /** Real facts, for the readout. */
  radiusKm: number
  dayHours: number
  yearDays: number
  au: number
  /** Axial tilt, radians. */
  tilt: number
  /** Surface palette for the shader (meaning depends on the surface type). */
  colors: [string, string, string]
  /** Band frequency for gas and ice giants. */
  bands?: number
  /** Storm: latitude (-1..1), size, strength. */
  storm?: [number, number, number]
  atmosphere?: string
  atmosphereStrength?: number
  clouds?: boolean
  ring?: { inner: number; outer: number; color: string; opacity: number; bands: number }
  /** Two colours for the orb on the picker chip. */
  swatch: [string, string]
}

export const BODIES: Body[] = [
  {
    id: 'sun',
    star: true,
    surface: Surface.Rocky,
    radius: 3.2,
    orbit: 0,
    phase: 0,
    radiusKm: 696340,
    dayHours: 609.1,
    yearDays: 0,
    au: 0,
    tilt: 0.13,
    colors: ['#ffb347', '#fff1c4', '#ff7a1a'],
    swatch: ['#fff3c8', '#ff8a1f'],
  },
  {
    id: 'mercury',
    surface: Surface.Rocky,
    radius: 0.32,
    orbit: 6.6,
    phase: 0.4,
    radiusKm: 2440,
    dayHours: 4222.6,
    yearDays: 88,
    au: 0.39,
    tilt: 0.0006,
    colors: ['#8c8580', '#c9c1b8', '#4d4844'],
    swatch: ['#d6cec4', '#5b5550'],
  },
  {
    id: 'venus',
    surface: Surface.Venus,
    radius: 0.62,
    orbit: 9.2,
    phase: 2.2,
    radiusKm: 6052,
    dayHours: 2802,
    yearDays: 225,
    au: 0.72,
    tilt: 3.096,
    colors: ['#e8cf96', '#f7ead0', '#c79a52'],
    atmosphere: '#ffe0a8',
    atmosphereStrength: 0.7,
    swatch: ['#f7e7c2', '#c9963f'],
  },
  {
    id: 'earth',
    surface: Surface.Earth,
    radius: 0.66,
    orbit: 12,
    phase: 4.1,
    radiusKm: 6371,
    dayHours: 23.9,
    yearDays: 365.25,
    au: 1,
    tilt: 0.41,
    colors: ['#0f4d86', '#2e6b2f', '#e9f2f7'],
    atmosphere: '#6ec8ff',
    atmosphereStrength: 1.1,
    clouds: true,
    swatch: ['#69c0ff', '#1d5d3a'],
  },
  {
    id: 'mars',
    surface: Surface.Mars,
    radius: 0.45,
    orbit: 15.6,
    phase: 5.6,
    radiusKm: 3390,
    dayHours: 24.6,
    yearDays: 687,
    au: 1.52,
    tilt: 0.44,
    colors: ['#c1582c', '#6e2c16', '#f4ece6'],
    atmosphere: '#ff9a6b',
    atmosphereStrength: 0.35,
    swatch: ['#ef8a55', '#6e2c16'],
  },
  {
    id: 'jupiter',
    surface: Surface.Gas,
    radius: 1.9,
    orbit: 24,
    phase: 1.2,
    radiusKm: 69911,
    dayHours: 9.9,
    yearDays: 4333,
    au: 5.2,
    tilt: 0.05,
    colors: ['#b98a5e', '#efe2c8', '#b5452e'],
    bands: 14,
    storm: [-0.38, 0.17, 0.9],
    atmosphere: '#f2d3a6',
    atmosphereStrength: 0.45,
    swatch: ['#efdcbc', '#a46a3e'],
  },
  {
    id: 'saturn',
    surface: Surface.Gas,
    radius: 1.6,
    orbit: 33,
    phase: 3.3,
    radiusKm: 58232,
    dayHours: 10.7,
    yearDays: 10759,
    au: 9.58,
    tilt: 0.47,
    colors: ['#c9a874', '#f1e3c0', '#d8b27c'],
    bands: 11,
    atmosphere: '#ffe2ae',
    atmosphereStrength: 0.4,
    ring: { inner: 1.25, outer: 2.3, color: '#e2cfa6', opacity: 0.85, bands: 26 },
    swatch: ['#f3dfb4', '#a8834a'],
  },
  {
    id: 'uranus',
    surface: Surface.Ice,
    radius: 1.05,
    orbit: 41,
    phase: 0.9,
    radiusKm: 25362,
    dayHours: 17.2,
    yearDays: 30687,
    au: 19.2,
    tilt: 1.71,
    colors: ['#8fd7e0', '#b9eef2', '#5fb3c2'],
    bands: 6,
    atmosphere: '#a8f1ff',
    atmosphereStrength: 0.6,
    ring: { inner: 1.55, outer: 1.95, color: '#9fc3cc', opacity: 0.35, bands: 9 },
    swatch: ['#c7f3f6', '#4fa3b4'],
  },
  {
    id: 'neptune',
    surface: Surface.Ice,
    radius: 1.0,
    orbit: 48,
    phase: 4.8,
    radiusKm: 24622,
    dayHours: 16.1,
    yearDays: 60190,
    au: 30.05,
    tilt: 0.49,
    colors: ['#2f5bd3', '#5d8bf0', '#1b2f86'],
    bands: 8,
    storm: [-0.3, 0.12, 0.7],
    atmosphere: '#6f9bff',
    atmosphereStrength: 0.7,
    swatch: ['#7aa2ff', '#1c3290'],
  },
]

export const bodyById = (id: BodyId) => BODIES.find((b) => b.id === id)!

/** Belt between Mars and Jupiter, scene units. */
export const ASTEROID_BELT = { inner: 18.5, outer: 21.5 }
/** Earth's Moon, relative to Earth. */
export const MOON = { radius: 0.18, orbit: 1.25, periodScale: 6 }

/** Angular speed on the orbit (rad/s) at time-speed 1: Kepler-ish, Earth ≈ 50 s per year. */
export function orbitalSpeed(b: Body) {
  return b.orbit ? 0.125 * Math.pow(12 / b.orbit, 1.5) : 0
}

/** Zoom (0 = closest, 1 = farthest) → camera distance. Logarithmic, so both ends feel even. */
export function zoomToDistance(zoom: number, focus: Body | null) {
  const [near, far] = focus ? [focus.radius * (focus.star ? 1.6 : 2.1), focus.radius * (focus.star ? 7 : 14)] : [20, 140]
  return near * Math.pow(far / near, zoom)
}

export const ZOOM_DEFAULT = { system: 0.55, focus: 0.2 }
