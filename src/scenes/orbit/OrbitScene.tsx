import { Html, PerspectiveCamera } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useT } from '../../i18n'
import { onGesture, pointer, twoHand } from '../../input/pointer'
import { useGrab } from '../../input/useGrab'
import { useApp } from '../../state/appStore'
import {
  ASTEROID_BELT,
  BODIES,
  MOON,
  Surface,
  ZOOM_DEFAULT,
  bodyById,
  orbitalSpeed,
  zoomToDistance,
  type Body,
  type BodyId,
} from './planets'
import {
  atmosphereFragment,
  atmosphereVertex,
  cloudFragment,
  ringFragment,
  ringVertex,
  sphereVertex,
  sunFragment,
  surfaceFragment,
} from './planetShader'

// ─── Camera feel ──────────────────────────────────────────────────────────
/** Full screen width of drag = this many turns. */
const YAW_PER_SCREEN = Math.PI * 1.1
const PITCH_PER_SCREEN = Math.PI * 0.6
const PITCH_LIMIT = 1.35
/** After release the camera keeps drifting and slows down with this rate (1/s). */
const INERTIA_DECAY = 1.8
/** Flight time when focusing a body or returning to the system, ms. */
const FLY_MS = 1500
/**
 * A pinch shorter and stiller than this is a "tap": it picks a body. Generous on purpose,
 * since a hand pinch takes a few frames to register and the cursor drifts slightly.
 */
const TAP_MS = 700
const TAP_PX = 30
/** Movement below this (px) doesn't rotate yet, so a tap never nudges the view. */
const DRAG_DEADZONE = 8
/** A body counts as "under the cursor" within this many px of its disc (small planets!). */
const PICK_TOLERANCE_PX = 34
/** Two-hand zoom: how much zoom one doubling of hand distance gives. */
const PINCH2_GAIN = 0.6
/** Wheel: zoom per pixel of scroll. */
const WHEEL_GAIN = 0.0011
/** Zooming this far past "farthest" while focused returns to the whole system. */
const EXIT_OVERSHOOT = 0.22

const SUN_POS = new THREE.Vector3(0, 0, 0)
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** Live world positions of all bodies, written by the scene each frame. */
const positions: Record<string, THREE.Vector3> = Object.fromEntries(
  [...BODIES.map((b) => b.id), 'moon'].map((id) => [id, new THREE.Vector3()]),
)

export function focusBody(id: BodyId | null) {
  const st = useApp.getState()
  if (st.orbitFocus === id) return
  useApp.setState({ orbitFocus: id, orbitZoom: id ? ZOOM_DEFAULT.focus : ZOOM_DEFAULT.system })
}

function Stars() {
  const geom = useMemo(() => {
    const count = 3000
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const u = Math.random() * 2 - 1
      const a = Math.random() * Math.PI * 2
      const s = Math.sqrt(1 - u * u)
      const r = 400
      pos.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3)
      c.setHSL(0.55 + Math.random() * 0.12, 0.35, 0.55 + Math.random() * 0.4)
      const b = Math.random() < 0.04 ? 1.4 : 0.5 + Math.random() * 0.4
      col.set([c.r * b, c.g * b, c.b * b], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [])
  useEffect(() => () => geom.dispose(), [geom])
  return (
    <points geometry={geom} frustumCulled={false}>
      <pointsMaterial size={1.6} sizeAttenuation={false} vertexColors depthWrite={false} toneMapped={false} />
    </points>
  )
}

function AsteroidBelt() {
  const ref = useRef<THREE.Points>(null)
  const geom = useMemo(() => {
    const count = 2200
    const pos = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const r = ASTEROID_BELT.inner + Math.random() * (ASTEROID_BELT.outer - ASTEROID_BELT.inner)
      pos.set([Math.cos(a) * r, (Math.random() - 0.5) * 0.7, Math.sin(a) * r], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [])
  useEffect(() => () => geom.dispose(), [geom])
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y -= dt * 0.012 * useApp.getState().orbitSpeed
  })
  return (
    <points ref={ref} geometry={geom}>
      <pointsMaterial size={1.4} sizeAttenuation={false} color="#8d8173" transparent opacity={0.7} depthWrite={false} />
    </points>
  )
}

function OrbitLines({ focus }: { focus: BodyId | null }) {
  const geom = useMemo(() => {
    const seg = 256
    const pts = new Float32Array((seg + 1) * 3)
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2
      pts.set([Math.cos(a), 0, Math.sin(a)], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3))
    return g
  }, [])
  const lines = useMemo(
    () =>
      BODIES.filter((b) => b.orbit).map((b) => {
        const l = new THREE.Line(
          geom,
          new THREE.LineBasicMaterial({ color: '#9fb6c8', transparent: true, opacity: 0.1, depthWrite: false }),
        )
        l.scale.setScalar(b.orbit)
        l.userData.id = b.id
        return l
      }),
    [geom],
  )
  useEffect(() => {
    for (const l of lines) {
      const m = l.material as THREE.LineBasicMaterial
      const on = l.userData.id === focus
      m.color.set(on ? '#7df9ff' : '#9fb6c8')
      m.opacity = on ? 0.35 : 0.1
    }
  }, [lines, focus])
  useEffect(
    () => () => {
      geom.dispose()
      lines.forEach((l) => (l.material as THREE.Material).dispose())
    },
    [geom, lines],
  )
  return (
    <>
      {lines.map((l) => (
        <primitive key={l.userData.id} object={l} />
      ))}
    </>
  )
}

function useSurfaceMaterials(body: Body) {
  const mats = useMemo(() => {
    const atmo = new THREE.Color(body.atmosphere ?? '#000000')
    const [a, b, c] = body.colors.map((h) => new THREE.Color(h))
    const surface = new THREE.ShaderMaterial({
      vertexShader: sphereVertex,
      fragmentShader: body.star ? sunFragment : surfaceFragment,
      uniforms: {
        uKind: { value: body.surface },
        uTime: { value: 0 },
        uSunPos: { value: SUN_POS },
        uAtmo: { value: atmo },
        uAtmoStrength: { value: body.atmosphere ? (body.atmosphereStrength ?? 1) : 0 },
        uColA: { value: a },
        uColB: { value: b },
        uColC: { value: c },
        uBands: { value: body.bands ?? 10 },
        uStorm: { value: new THREE.Vector3(...(body.storm ?? [0, 0, 0])) },
        uSeed: { value: BODIES.indexOf(body) * 3.17 },
      },
    })
    const clouds = body.clouds
      ? new THREE.ShaderMaterial({
          vertexShader: sphereVertex,
          fragmentShader: cloudFragment,
          uniforms: { uTime: { value: 0 }, uSunPos: { value: SUN_POS } },
          transparent: true,
          depthWrite: false,
        })
      : null
    const atmosphere = body.atmosphere
      ? new THREE.ShaderMaterial({
          vertexShader: atmosphereVertex,
          fragmentShader: atmosphereFragment,
          uniforms: { uAtmo: { value: atmo }, uSunPos: { value: SUN_POS }, uStrength: { value: body.atmosphereStrength ?? 1 } },
          side: THREE.BackSide,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        })
      : null
    const ring = body.ring
      ? new THREE.ShaderMaterial({
          vertexShader: ringVertex,
          fragmentShader: ringFragment,
          uniforms: {
            uSunPos: { value: SUN_POS },
            uCenter: { value: positions[body.id] },
            uPlanetRadius: { value: body.radius },
            uInner: { value: body.ring.inner },
            uOuter: { value: body.ring.outer },
            uColor: { value: new THREE.Color(body.ring.color) },
            uOpacity: { value: body.ring.opacity },
            uBands: { value: body.ring.bands },
          },
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
        })
      : null
    return { surface, clouds, atmosphere, ring }
  }, [body])
  useEffect(() => () => Object.values(mats).forEach((m) => m?.dispose()), [mats])
  return mats
}

interface BodyProps {
  body: Body
  register: (id: string, group: THREE.Object3D | null) => void
  label: string
  showLabel: boolean
  hovered: boolean
}

function CelestialBody({ body, register, label, showLabel, hovered }: BodyProps) {
  const orbitGroup = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const clouds = useRef<THREE.Mesh>(null)
  const mats = useSurfaceMaterials(body)

  useEffect(() => {
    register(body.id, orbitGroup.current)
    return () => register(body.id, null)
  }, [body.id, register])

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    mats.surface.uniforms.uTime.value = t
    if (mats.clouds) mats.clouds.uniforms.uTime.value = t
    // Spin: faster for short days, capped so nothing blurs.
    if (spin.current) spin.current.rotation.y += dt * Math.min(0.5, 6 / Math.max(10, body.dayHours))
    if (clouds.current) clouds.current.rotation.y += dt * 0.01
  })

  const r = body.radius
  return (
    <group ref={orbitGroup}>
      <group rotation={[0, 0, body.tilt]}>
        <group ref={spin}>
          <mesh material={mats.surface}>
            <sphereGeometry args={[r, 96, 72]} />
          </mesh>
          {mats.clouds && (
            <mesh ref={clouds} material={mats.clouds} scale={1.012}>
              <sphereGeometry args={[r, 72, 54]} />
            </mesh>
          )}
        </group>
        {mats.atmosphere && (
          <mesh material={mats.atmosphere} scale={1.1}>
            <sphereGeometry args={[r, 48, 36]} />
          </mesh>
        )}
        {mats.ring && body.ring && (
          <mesh material={mats.ring} rotation={[-Math.PI / 2, 0, 0]} scale={r}>
            <ringGeometry args={[body.ring.inner, body.ring.outer, 160, 1]} />
          </mesh>
        )}
      </group>
      {showLabel && (
        <Html position={[0, r + (body.star ? 0.8 : 0.45), 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div className="planet-label" data-hover={hovered}>
            {label}
          </div>
        </Html>
      )}
    </group>
  )
}

function SunGlow() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'rgba(255,230,180,0.9)')
    grad.addColorStop(0.35, 'rgba(255,170,80,0.35)')
    grad.addColorStop(1, 'rgba(255,140,60,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <sprite scale={bodyById('sun').radius * 4.4}>
      <spriteMaterial
        map={tex}
        color={new THREE.Color(1.05, 0.82, 0.6)}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </sprite>
  )
}

function Moon() {
  const ref = useRef<THREE.Mesh>(null)
  const angle = useRef(0)
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: sphereVertex,
        fragmentShader: surfaceFragment,
        uniforms: {
          uKind: { value: Surface.Rocky },
          uTime: { value: 0 },
          uSunPos: { value: SUN_POS },
          uAtmo: { value: new THREE.Color(0, 0, 0) },
          uAtmoStrength: { value: 0 },
          uColA: { value: new THREE.Color('#6c6c6e') },
          uColB: { value: new THREE.Color('#c9c9cb') },
          uColC: { value: new THREE.Color('#58585a') },
          uBands: { value: 0 },
          uStorm: { value: new THREE.Vector3() },
          uSeed: { value: 7.7 },
        },
      }),
    [],
  )
  useEffect(() => () => mat.dispose(), [mat])
  useFrame((_, dt) => {
    angle.current += dt * orbitalSpeed(bodyById('earth')) * MOON.periodScale * useApp.getState().orbitSpeed
    const e = positions.earth
    ref.current?.position.set(e.x + Math.cos(angle.current) * MOON.orbit, e.y, e.z + Math.sin(angle.current) * MOON.orbit)
    if (ref.current) positions.moon.copy(ref.current.position)
  })
  return (
    <mesh ref={ref} material={mat}>
      <sphereGeometry args={[MOON.radius, 48, 36]} />
    </mesh>
  )
}

export function OrbitScene() {
  const t = useT()
  const focus = useApp((s) => s.orbitFocus)
  const get = useThree((s) => s.get)
  const [hovered, setHovered] = useState<string | null>(null)
  const hoveredRef = useRef<string | null>(null)

  const groups = useRef<Record<string, THREE.Object3D | null>>({})
  const register = useMemo(
    () => (id: string, group: THREE.Object3D | null) => {
      groups.current[id] = group
    },
    [],
  )

  const angles = useRef<Record<string, number>>(Object.fromEntries(BODIES.map((b) => [b.id, b.phase])))
  const view = useRef({ yaw: 0.5, pitch: 0.55, dist: zoomToDistance(ZOOM_DEFAULT.system, null), vYaw: 0, vPitch: 0 })
  const target = useRef(new THREE.Vector3())
  const fly = useRef({ from: new THREE.Vector3(), start: -1e9 })
  const held = useRef(false)
  const lastMove = useRef(0)
  const tap = useRef({ start: 0, travel: 0, target: null as BodyId | null })
  const pinchZoom = useRef(0)
  const overshoot = useRef(0)
  const projected = useMemo(() => new THREE.Vector3(), [])

  // A new focus: fly from wherever the camera is looking now.
  const prevFocus = useRef(focus)
  useEffect(() => {
    if (prevFocus.current === focus) return
    prevFocus.current = focus
    fly.current = { from: target.current.clone(), start: performance.now() }
    overshoot.current = 0
  }, [focus])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') focusBody(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  /**
   * The body nearest to the cursor on screen, measured against its projected disc with a
   * minimum tolerance: far more forgiving than a ray hit for tiny, distant planets.
   */
  const pick = (): BodyId | null => {
    const camera = get().camera as THREE.PerspectiveCamera
    const W = window.innerWidth
    const H = window.innerHeight
    const sx = pointer.x * W
    const sy = pointer.y * H
    const halfTan = Math.tan((camera.fov * Math.PI) / 360)
    let best: BodyId | null = null
    let bestScore = 1
    for (const b of BODIES) {
      const pos = b.orbit ? positions[b.id] : SUN_POS
      projected.copy(pos).project(camera)
      if (projected.z > 1) continue // behind the camera
      const px = ((projected.x + 1) / 2) * W
      const py = ((1 - projected.y) / 2) * H
      const rPx = (b.radius / (pos.distanceTo(camera.position) * halfTan)) * (H / 2)
      const score = Math.hypot(px - sx, py - sy) / Math.max(rPx * 1.25, PICK_TOLERANCE_PX)
      if (score < bestScore) {
        best = b.id
        bestScore = score
      }
    }
    return best
  }

  /** Zoom change; zooming far out past the limit while focused returns to the system. */
  const zoomTo = (next: number) => {
    const st = useApp.getState()
    if (st.orbitFocus && next > 1) {
      overshoot.current = next - 1
      if (overshoot.current > EXIT_OVERSHOOT) focusBody(null)
      else if (st.orbitZoom !== 1) useApp.setState({ orbitZoom: 1 })
      return
    }
    overshoot.current = 0
    useApp.setState({ orbitZoom: clamp(next, 0, 1) })
  }

  useGrab({
    start: () => {
      held.current = true
      view.current.vYaw = 0
      view.current.vPitch = 0
      lastMove.current = performance.now()
      // The body under the cursor when the pinch lands is the one a tap will pick.
      tap.current = { start: performance.now(), travel: 0, target: pick() }
    },
    move: (e) => {
      tap.current.travel += Math.hypot(e.dx * window.innerWidth, e.dy * window.innerHeight)
      // Both hands pinching: that's a zoom, the drag waits. Tiny moves may still be a tap.
      if (twoHand.active || tap.current.travel < DRAG_DEADZONE) return
      const v = view.current
      const now = performance.now()
      const dt = Math.max(1 / 120, (now - lastMove.current) / 1000)
      lastMove.current = now
      const dYaw = -e.dx * YAW_PER_SCREEN
      const dPitch = e.dy * PITCH_PER_SCREEN
      v.yaw += dYaw
      v.pitch = clamp(v.pitch + dPitch, -PITCH_LIMIT, PITCH_LIMIT)
      v.vYaw += (dYaw / dt - v.vYaw) * 0.35
      v.vPitch += (dPitch / dt - v.vPitch) * 0.35
    },
    end: () => {
      held.current = false
      const tp = tap.current
      if (performance.now() - tp.start < TAP_MS && tp.travel < TAP_PX) {
        view.current.vYaw = view.current.vPitch = 0
        const id = tp.target ?? pick()
        if (id) focusBody(id)
        return
      }
      if (performance.now() - lastMove.current > 120) view.current.vYaw = view.current.vPitch = 0
    },
    cancel: () => {
      held.current = false
    },
  })

  useEffect(
    () =>
      onGesture((g) => {
        if (g.type === 'wheel') {
          const base = useApp.getState().orbitZoom + (g.delta > 0 ? overshoot.current : 0)
          zoomTo(base + g.delta * WHEEL_GAIN)
        } else if (g.type !== 'pinch2') {
          return
        } else if (g.phase === 'start') {
          pinchZoom.current = useApp.getState().orbitZoom
          view.current.vYaw = view.current.vPitch = 0
        } else if (g.phase === 'move') {
          // Hands apart (scale > 1) → closer; together → farther.
          zoomTo(pinchZoom.current - Math.log2(Math.max(0.05, g.scale)) * PINCH2_GAIN)
        }
      }),
    // zoomTo only reads refs and the store, so subscribing once is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30)
    const st = useApp.getState()

    // Bodies move along their orbits.
    for (const b of BODIES) {
      if (!b.orbit) continue
      angles.current[b.id] += orbitalSpeed(b) * st.orbitSpeed * dt
      const a = angles.current[b.id]
      positions[b.id].set(Math.cos(a) * b.orbit, 0, Math.sin(a) * b.orbit)
      groups.current[b.id]?.position.copy(positions[b.id])
    }

    // Camera: coast after release, follow the focused body, fly between targets.
    const v = view.current
    if (!held.current || twoHand.active) {
      const k = Math.exp(-INERTIA_DECAY * dt)
      v.vYaw = v.vYaw * k + (st.orbitFocus ? 0 : 0.02) * (1 - k)
      v.vPitch *= k
      v.yaw += v.vYaw * dt
      v.pitch = clamp(v.pitch + v.vPitch * dt, -PITCH_LIMIT, PITCH_LIMIT)
    }
    const focused = st.orbitFocus ? bodyById(st.orbitFocus) : null
    const desired = focused ? positions[focused.id] : SUN_POS
    const p = Math.min(1, (performance.now() - fly.current.start) / FLY_MS)
    if (p < 1) target.current.lerpVectors(fly.current.from, desired, ease(p))
    else target.current.copy(desired)

    // Upright screens see less sideways: step back so the system's width still fits.
    const aspect = state.size.width / Math.max(1, state.size.height)
    const narrow = aspect < 1.2 ? Math.pow(1.2 / aspect, 0.8) : 1
    const wantDist = zoomToDistance(st.orbitZoom, focused) * narrow
    v.dist += (wantDist - v.dist) * (1 - Math.exp(-dt * (p < 1 ? 2.2 : 5)))
    const cp = Math.cos(v.pitch)
    state.camera.position.set(
      target.current.x + v.dist * cp * Math.sin(v.yaw),
      target.current.y + v.dist * Math.sin(v.pitch),
      target.current.z + v.dist * cp * Math.cos(v.yaw),
    )
    state.camera.lookAt(target.current)

    // Hover: the body under the cursor lights up its label.
    const h = pointer.present && pointer.overScene && !held.current && !st.orbitFocus ? pick() : null
    if (h !== hoveredRef.current) {
      hoveredRef.current = h
      setHovered(h)
    }
  })

  return (
    <>
      <PerspectiveCamera makeDefault fov={42} near={0.02} far={2000} position={[0, 30, 60]} />
      <color attach="background" args={['#020306']} />
      <Stars />
      <SunGlow />
      <OrbitLines focus={focus} />
      <AsteroidBelt />
      {BODIES.map((b) => (
        <CelestialBody
          key={b.id}
          body={b}
          register={register}
          label={t.orbit.bodies[b.id].name}
          showLabel={!focus}
          hovered={hovered === b.id}
        />
      ))}
      <Moon />
    </>
  )
}
