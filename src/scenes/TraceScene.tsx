import { Grid, Line, PerspectiveCamera } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import * as THREE from 'three'
import { useGrab } from '../input/useGrab'
import { TRACE_COLORS, useApp, type TraceEffect } from '../state/appStore'
import { screenToPlane, useFlatViewport } from './useFlatViewport'

type LineRef = ComponentRef<typeof Line>

interface Stroke {
  id: number
  points: THREE.Vector3[]
  color: string
  effect: TraceEffect
  /** performance.now() when the stroke was finished; drives the Fade effect. */
  born: number
}

/** Minimum distance between recorded points, in world units. */
const MIN_STEP = 0.012
/** Spacing of the resampled, smoothed curve. */
const SMOOTH_STEP = 0.018
const MAX_POINTS = 6000
const GLOW = 2.6
const WIDTH = 3.6

/** Fade effect: visible for HOLD ms, then dissolves over FADE ms. */
const FADE_HOLD = 2200
const FADE_TIME = 1600

// Strokes survive switching tabs; they only go away with Clear (or by fading).
let savedStrokes: Stroke[] = []
let nextId = 1

function smooth(points: THREE.Vector3[]): THREE.Vector3[] {
  if (points.length < 3) return points
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
  const n = Math.max(2, Math.ceil(curve.getLength() / SMOOTH_STEP))
  return curve.getSpacedPoints(n)
}

/** Bright body with soft fade at both ends (only the start while the stroke is live). */
function strokeColors(count: number, live: boolean, hex: string, gain: number): [number, number, number][] {
  const c = new THREE.Color(hex)
  const fade = 10
  const out: [number, number, number][] = []
  for (let i = 0; i < count; i++) {
    const head = Math.min(1, i / fade)
    const tail = live ? 1 : Math.min(1, (count - 1 - i) / fade)
    const b = (0.25 + 0.75 * Math.min(head, tail)) * gain
    out.push([c.r * b, c.g * b, c.b * b])
  }
  return out
}

interface StrokeProps {
  points: THREE.Vector3[]
  color: string
  effect: TraceEffect
  live?: boolean
  born?: number
  onExpire?: () => void
}

function StrokeLine({ points, color, effect, live = false, born = 0, onExpire }: StrokeProps) {
  const body = useMemo(
    () => strokeColors(points.length, live, color, effect === 'flow' ? GLOW * 0.3 : GLOW),
    [points, live, color, effect],
  )
  const pulse = useMemo(
    () => (effect === 'flow' ? strokeColors(points.length, live, color, GLOW * 1.5) : null),
    [points, live, color, effect],
  )
  const bodyRef = useRef<LineRef>(null)
  const pulseRef = useRef<LineRef>(null)
  const expired = useRef(false)

  useFrame((_, dt) => {
    if (pulseRef.current) pulseRef.current.material.dashOffset -= dt * 1.4
    if (effect === 'fade' && !live && bodyRef.current) {
      const age = performance.now() - born
      const k = 1 - Math.min(1, Math.max(0, (age - FADE_HOLD) / FADE_TIME))
      bodyRef.current.material.opacity = k * k
      if (k <= 0 && !expired.current) {
        expired.current = true
        onExpire?.()
      }
    }
  })

  if (points.length < 2) return null
  return (
    <>
      <Line
        ref={bodyRef}
        points={points}
        vertexColors={body}
        color="white"
        lineWidth={WIDTH}
        transparent={effect === 'fade'}
        toneMapped={false}
      />
      {pulse && (
        <Line
          ref={pulseRef}
          points={points}
          vertexColors={pulse}
          color="white"
          lineWidth={WIDTH * 1.15}
          dashed
          dashSize={0.18}
          gapSize={0.32}
          toneMapped={false}
        />
      )}
    </>
  )
}

export function TraceScene() {
  const vp = useFlatViewport()
  const clearToken = useApp((s) => s.traceClearToken)
  const colorId = useApp((s) => s.traceColor)
  const effect = useApp((s) => s.traceEffect)
  const color = TRACE_COLORS.find((c) => c.id === colorId)?.value ?? TRACE_COLORS[0].value

  const [strokes, setStrokes] = useState<Stroke[]>(savedStrokes)
  const [live, setLive] = useState<THREE.Vector3[] | null>(null)
  const liveRef = useRef<THREE.Vector3[] | null>(null)

  useEffect(() => {
    savedStrokes = strokes
    useApp.setState({ traceStrokes: strokes.length })
  }, [strokes])

  const firstClear = useRef(clearToken)
  useEffect(() => {
    if (clearToken === firstClear.current) return
    liveRef.current = null
    setLive(null)
    setStrokes([])
  }, [clearToken])

  const finish = () => {
    const pts = liveRef.current
    liveRef.current = null
    setLive(null)
    if (pts && pts.length >= 2) {
      // Colour and effect are read at release, so the whole stroke uses one style.
      const { traceColor, traceEffect } = useApp.getState()
      const hex = TRACE_COLORS.find((c) => c.id === traceColor)?.value ?? TRACE_COLORS[0].value
      setStrokes((s) => [
        ...s,
        { id: nextId++, points: smooth(pts), color: hex, effect: traceEffect, born: performance.now() },
      ])
    }
  }

  const expire = (id: number) => setStrokes((s) => s.filter((x) => x.id !== id))

  useGrab({
    start: (e) => {
      const [x, y] = screenToPlane(e.x, e.y, vp)
      const pts = [new THREE.Vector3(x, y, 0)]
      liveRef.current = pts
      setLive(pts.slice())
    },
    move: (e) => {
      const pts = liveRef.current
      if (!pts || pts.length >= MAX_POINTS) return
      const [x, y] = screenToPlane(e.x, e.y, vp)
      const last = pts[pts.length - 1]
      if (Math.hypot(x - last.x, y - last.y) < MIN_STEP) return
      pts.push(new THREE.Vector3(x, y, 0))
      setLive(pts.slice())
    },
    end: finish,
    // Hand left the frame / window lost focus: the stroke simply ends where it was.
    cancel: finish,
  })

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0, 10]} fov={40} />
      <color attach="background" args={['#04060a']} />
      <Grid
        rotation={[Math.PI / 2, 0, 0]}
        position={[0, 0, -0.05]}
        args={[40, 40]}
        cellSize={0.25}
        cellThickness={0.5}
        cellColor="#0f1820"
        sectionSize={1.25}
        sectionThickness={0.8}
        sectionColor="#16303d"
        fadeDistance={40}
        fadeStrength={0}
        side={THREE.DoubleSide}
        infiniteGrid
      />
      {strokes.map((s) => (
        <StrokeLine
          key={s.id}
          points={s.points}
          color={s.color}
          effect={s.effect}
          born={s.born}
          onExpire={() => expire(s.id)}
        />
      ))}
      {live && <StrokeLine points={live} color={color} effect={effect} live />}
    </>
  )
}
