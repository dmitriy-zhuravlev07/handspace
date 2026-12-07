import { PerspectiveCamera } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { pointer } from '../input/pointer'
import { useGrab } from '../input/useGrab'
import { FIELD_MAX_NODES, useApp, type FieldMode } from '../state/appStore'
import { useQualitySettings } from '../state/quality'
import { screenToPlane, useFlatViewport } from './useFlatViewport'

// ─── Field ────────────────────────────────────────────────────────────────
/** Spring pulling every particle back home (1/s²). */
const SPRING = 14
/** Velocity damping (1/s). */
const DAMPING = 3.4
/** Force strength relative to spring × radius. */
const FORCE = 1.6

// ─── Wake: fast sweeps drag particles along the motion ────────────────────
/** How much of the cursor's velocity is passed on to nearby particles. */
const WAKE = 7
/** Cursor velocity smoothing (0..1 per frame). */
const WAKE_SMOOTH = 0.35

// ─── Shockwave on release ─────────────────────────────────────────────────
/** Ring speed, in visible-heights per second. */
const SHOCK_SPEED = 1.15
/** Ring thickness, fraction of the visible height. */
const SHOCK_WIDTH = 0.07
const SHOCK_LIFE = 1.3
/** Push of the ring front, relative to spring × height. */
const SHOCK_FORCE = 1.7
/** Holding longer charges the wave, up to this many seconds. */
const SHOCK_CHARGE = 1.5
const MAX_SHOCKS = 4

// ─── Gravity nodes: hold still to drop one ────────────────────────────────
/** Reach of a node, fraction of the visible height. */
const NODE_RADIUS = 0.17
/** Pull of a node relative to spring × its radius. */
const NODE_FORCE = 1.1
/** Sideways component, so particles circle a node instead of piling up. */
const NODE_SPIN = 0.45
/** Hold the cursor this still (px) for this long (ms) to drop a node. */
const HOLD_MOVE_PX = 14
const HOLD_MS = 1000
/** The charge ring appears only after this long, so quick grabs stay clean. */
const HOLD_SHOW_MS = 250
/** A quick pinch within this many px of a node removes it. */
const NODE_HIT_PX = 30
const TAP_MS = 350

const COLORS: Record<FieldMode | 'base' | 'node', THREE.Color> = {
  base: new THREE.Color('#4a8fae'),
  attract: new THREE.Color('#5ef2ff'),
  repel: new THREE.Color('#ffb35e'),
  swirl: new THREE.Color('#b592ff'),
  node: new THREE.Color('#d8fdff'),
}

const vertexShader = /* glsl */ `
  attribute float aEnergy;
  uniform float uSize;
  uniform float uDpr;
  varying float vEnergy;
  void main() {
    vEnergy = aEnergy;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uDpr * (1.0 + aEnergy * 1.3) * (10.0 / -mv.z);
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uHot;
  varying float vEnergy;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.08, d);
    vec3 col = mix(uBase, uHot, vEnergy) * (1.0 + vEnergy * 2.4);
    gl_FragColor = vec4(col, a * (0.7 + vEnergy * 0.3));
  }
`

const NO_NODES: never[] = []

interface Shock {
  x: number
  y: number
  born: number
  power: number
}

/** A unit circle as a line, used for rings whose length or size changes per frame. */
function circleGeometry(segments = 128) {
  const pts = new Float32Array((segments + 1) * 3)
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2 - Math.PI / 2
    pts[i * 3] = Math.cos(a)
    pts[i * 3 + 1] = -Math.sin(a)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pts, 3))
  return g
}

function NodeMarker({ x, y, radius }: { x: number; y: number; radius: number }) {
  const ring = useRef<THREE.Mesh>(null)
  const core = useRef<THREE.Mesh>(null)
  const born = useRef(performance.now())
  useFrame((_, dt) => {
    if (ring.current) ring.current.rotation.z += dt * 0.6
    const k = Math.min(1, (performance.now() - born.current) / 350)
    const pop = k < 1 ? 1 + Math.sin(k * Math.PI) * 0.6 : 1
    core.current?.scale.setScalar(pop)
  })
  return (
    <group position={[x, y, 0.02]}>
      <mesh ref={core}>
        <circleGeometry args={[0.045, 32]} />
        <meshBasicMaterial color={COLORS.node.clone().multiplyScalar(3)} toneMapped={false} />
      </mesh>
      <mesh ref={ring}>
        <ringGeometry args={[0.11, 0.122, 48, 1, 0, Math.PI * 1.5]} />
        <meshBasicMaterial color={COLORS.node} transparent opacity={0.6} toneMapped={false} />
      </mesh>
      {/* Reach of the node */}
      <mesh>
        <ringGeometry args={[radius * 0.995, radius, 96]} />
        <meshBasicMaterial color={COLORS.node} transparent opacity={0.08} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

export function FieldScene() {
  const vp = useFlatViewport()
  const dpr = useThree((s) => s.viewport.dpr)
  const mode = useApp((s) => s.fieldMode)
  const radius = useApp((s) => s.fieldRadius)
  const nodesOn = useApp((s) => s.fieldNodesOn)
  const allNodes = useApp((s) => s.fieldNodes)
  // Switched off: nodes are kept but neither pull nor show, and no new ones are dropped.
  const nodes = nodesOn ? allNodes : NO_NODES
  const { particles } = useQualitySettings()

  const sim = useMemo(() => {
    const aspect = vp.width / vp.height
    const cols = Math.round(Math.sqrt(particles * aspect))
    const rows = Math.round(particles / cols)
    const n = cols * rows
    const w = vp.width * 1.06
    const h = vp.height * 1.06
    const home = new Float32Array(n * 3)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 3
        // Slight jitter so the grid reads as a material, not a spreadsheet.
        home[i] = (c / (cols - 1) - 0.5) * w + (Math.random() - 0.5) * (w / cols) * 0.35
        home[i + 1] = (r / (rows - 1) - 0.5) * h + (Math.random() - 0.5) * (h / rows) * 0.35
        home[i + 2] = 0
      }
    }
    const geom = new THREE.BufferGeometry()
    const pos = new THREE.BufferAttribute(home.slice(), 3)
    pos.setUsage(THREE.DynamicDrawUsage)
    const energy = new THREE.BufferAttribute(new Float32Array(n), 1)
    energy.setUsage(THREE.DynamicDrawUsage)
    geom.setAttribute('position', pos)
    geom.setAttribute('aEnergy', energy)
    geom.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(w, h))
    // Runs until it settles (around existing nodes, or at home), then sleeps.
    return { n, home, vel: new Float32Array(n * 3), geom, pos, energy, asleep: false }
  }, [vp.width, vp.height, particles])

  useEffect(() => () => sim.geom.dispose(), [sim])
  // New or removed nodes reshape the field: wake the simulation.
  useEffect(() => {
    sim.asleep = false
  }, [sim, nodes])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uSize: { value: 3.2 },
          uDpr: { value: 1 },
          uBase: { value: COLORS.base.clone() },
          uHot: { value: COLORS.repel.clone() },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => {
    material.uniforms.uDpr.value = dpr
  }, [material, dpr])

  // ── Interaction state (refs: read every frame, never re-render) ──
  const cursorVel = useRef({ x: 0, y: 0 })
  const lastCursor = useRef<{ x: number; y: number } | null>(null)
  const shocks = useRef<Shock[]>([])
  const grab = useRef({
    start: 0,
    holdStart: 0,
    anchorX: 0,
    anchorY: 0,
    moved: false,
    placed: false,
    /** Node under the cursor when the grab started: a quick tap removes it. */
    nodeId: null as number | null,
  })

  const screenPx = () => [pointer.x * window.innerWidth, pointer.y * window.innerHeight] as const

  useGrab({
    start: () => {
      const [x, y] = screenPx()
      const now = performance.now()
      const st = useApp.getState()
      const hit = (st.fieldNodesOn ? st.fieldNodes : []).find((n) => Math.hypot(n.x * window.innerWidth - x, n.y * window.innerHeight - y) < NODE_HIT_PX)
      grab.current = { start: now, holdStart: now, anchorX: x, anchorY: y, moved: false, placed: false, nodeId: hit?.id ?? null }
      sim.asleep = false
    },
    end: () => {
      const g = grab.current
      const held = performance.now() - g.start
      if (g.placed) return
      if (g.nodeId !== null && !g.moved && held < TAP_MS) {
        useApp.setState((s) => ({ fieldNodes: s.fieldNodes.filter((n) => n.id !== g.nodeId) }))
        return
      }
      if (!useApp.getState().fieldShock) return
      // Release: a shockwave from the cursor, stronger the longer the hold.
      const [x, y] = screenToPlane(pointer.x, pointer.y, vp)
      const power = 0.55 + Math.min(1, held / 1000 / SHOCK_CHARGE) * 0.75
      shocks.current = [...shocks.current.slice(-(MAX_SHOCKS - 1)), { x, y, born: performance.now(), power }]
      sim.asleep = false
    },
    // Hand lost / focus lost: no wave, the force simply stops.
  })

  const ring = useRef<THREE.Mesh>(null)
  const ringMat = useRef<THREE.MeshBasicMaterial>(null)
  const charge = useRef<THREE.Line>(null)
  const chargeGeom = useMemo(() => circleGeometry(), [])
  const chargeObj = useMemo(
    () =>
      new THREE.Line(
        chargeGeom,
        new THREE.LineBasicMaterial({ color: COLORS.node.clone().multiplyScalar(2.5), transparent: true, toneMapped: false }),
      ),
    [chargeGeom],
  )
  const shockGeom = useMemo(() => circleGeometry(160), [])
  const shockObjs = useMemo(
    () =>
      Array.from({ length: MAX_SHOCKS }, () => {
        const l = new THREE.Line(
          shockGeom,
          new THREE.LineBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }),
        )
        l.visible = false
        return l
      }),
    [shockGeom],
  )
  useEffect(
    () => () => {
      chargeGeom.dispose()
      shockGeom.dispose()
      ;(chargeObj.material as THREE.Material).dispose()
      shockObjs.forEach((o) => (o.material as THREE.Material).dispose())
    },
    [chargeGeom, shockGeom, chargeObj, shockObjs],
  )

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30)
    const now = performance.now()
    const { n, home, vel, pos, energy } = sim
    const p = pos.array as Float32Array
    const e = energy.array as Float32Array
    const H = vp.height

    const R = radius * H
    const R2 = R * R
    const [px, py] = screenToPlane(pointer.x, pointer.y, vp)
    const g = grab.current
    const grabbing = pointer.phase === 'grab'

    // Cursor velocity (world units / s), smoothed: drives the wake.
    const last = lastCursor.current
    if (last && pointer.present) {
      cursorVel.current.x += ((px - last.x) / dt - cursorVel.current.x) * WAKE_SMOOTH
      cursorVel.current.y += ((py - last.y) / dt - cursorVel.current.y) * WAKE_SMOOTH
    } else {
      cursorVel.current.x = cursorVel.current.y = 0
    }
    lastCursor.current = pointer.present ? { x: px, y: py } : null

    // Hold still while grabbing → drop a gravity node.
    let holdProgress = 0
    const { fieldWake, fieldNodesOn } = useApp.getState()
    if (grabbing && !g.placed && fieldNodesOn) {
      const [sx, sy] = screenPx()
      if (Math.hypot(sx - g.anchorX, sy - g.anchorY) > HOLD_MOVE_PX) {
        g.anchorX = sx
        g.anchorY = sy
        g.holdStart = now
        g.moved = true
      }
      const held = now - g.holdStart
      holdProgress = Math.max(0, (held - HOLD_SHOW_MS) / (HOLD_MS - HOLD_SHOW_MS))
      if (held >= HOLD_MS) {
        g.placed = true
        holdProgress = 0
        const node = { id: Math.round(now), x: pointer.x, y: pointer.y }
        useApp.setState((s) => ({ fieldNodes: [...s.fieldNodes, node].slice(-FIELD_MAX_NODES) }))
      }
    }

    // A grab that just dropped a node stops pushing until the fingers open.
    const active = grabbing && !g.placed
    const attract = mode === 'attract'
    const swirl = mode === 'swirl'
    const strength = SPRING * R * FORCE
    const damp = Math.exp(-DAMPING * dt)
    const energyScale = 1 / (R * 0.35)
    const wx = active && fieldWake ? cursorVel.current.x * WAKE : 0
    const wy = active && fieldWake ? cursorVel.current.y * WAKE : 0

    const NR = NODE_RADIUS * H
    const NR2 = NR * NR
    const nodeStrength = SPRING * NR * NODE_FORCE
    const nodeWorld = nodes.map((nd) => screenToPlane(nd.x, nd.y, vp))

    shocks.current = shocks.current.filter((s) => (now - s.born) / 1000 < SHOCK_LIFE)
    const shockList = shocks.current.map((s) => {
      const age = (now - s.born) / 1000
      return { x: s.x, y: s.y, r: age * SHOCK_SPEED * H, k: (1 - age / SHOCK_LIFE) * s.power * SPRING * H * SHOCK_FORCE }
    })
    const SW = SHOCK_WIDTH * H

    if (active || shockList.length) sim.asleep = false

    if (!sim.asleep) {
      let restless = active || shockList.length > 0
      for (let i = 0; i < n; i++) {
        const j = i * 3
        const x = p[j]
        const y = p[j + 1]
        const z = p[j + 2]
        let ax = (home[j] - x) * SPRING
        let ay = (home[j + 1] - y) * SPRING
        let az = -z * SPRING

        if (active) {
          const dx = x - px
          const dy = y - py
          const d2 = dx * dx + dy * dy
          if (d2 < R2) {
            const d = Math.sqrt(d2) + 1e-4
            const fall = (1 - d / R) * (1 - d / R)
            const f = fall * strength
            const nx = dx / d
            const ny = dy / d
            if (swirl) {
              // Vortex: around the cursor, with a gentle inward pull to keep it tight.
              const core = Math.min(1, d / (R * 0.12))
              ax += -ny * f * 1.1 - nx * f * 0.25 * core
              ay += nx * f * 1.1 - ny * f * 0.25 * core
            } else if (attract) {
              const core = Math.min(1, d / (R * 0.12)) // soft core: no singularity
              ax -= nx * f * core
              ay -= ny * f * core
            } else {
              ax += nx * f
              ay += ny * f
            }
            az += f * 0.4
            ax += wx * fall
            ay += wy * fall
          }
        }

        for (let k = 0; k < nodeWorld.length; k++) {
          const dx = x - nodeWorld[k][0]
          const dy = y - nodeWorld[k][1]
          const d2 = dx * dx + dy * dy
          if (d2 < NR2) {
            const d = Math.sqrt(d2) + 1e-4
            const f = (1 - d / NR) * (1 - d / NR) * nodeStrength
            const core = Math.min(1, d / (NR * 0.18))
            const nx = dx / d
            const ny = dy / d
            ax += (-nx * core - ny * NODE_SPIN) * f
            ay += (-ny * core + nx * NODE_SPIN) * f
          }
        }

        for (let k = 0; k < shockList.length; k++) {
          const s = shockList[k]
          const dx = x - s.x
          const dy = y - s.y
          const d = Math.sqrt(dx * dx + dy * dy) + 1e-4
          const off = Math.abs(d - s.r)
          if (off < SW) {
            const f = (1 - off / SW) * s.k
            ax += (dx / d) * f
            ay += (dy / d) * f
            az += f * 0.25
          }
        }

        const vx = (vel[j] + ax * dt) * damp
        const vy = (vel[j + 1] + ay * dt) * damp
        const vz = (vel[j + 2] + az * dt) * damp
        vel[j] = vx
        vel[j + 1] = vy
        vel[j + 2] = vz
        p[j] = x + vx * dt
        p[j + 1] = y + vy * dt
        p[j + 2] = z + vz * dt

        const ox = p[j] - home[j]
        const oy = p[j + 1] - home[j + 1]
        const target = Math.min(1, Math.sqrt(ox * ox + oy * oy + p[j + 2] * p[j + 2]) * energyScale)
        const de = (target - e[i]) * 0.25
        e[i] += de
        if (!restless && (Math.abs(de) > 0.002 || Math.abs(vx) + Math.abs(vy) + Math.abs(vz) > 0.0015)) restless = true
      }
      pos.needsUpdate = true
      energy.needsUpdate = true
      // Settled (around the nodes, or back home): stop until something changes.
      if (!restless) {
        vel.fill(0)
        sim.asleep = true
      }
    }

    const hot = COLORS[mode]
    ;(material.uniforms.uHot.value as THREE.Color).lerp(hot, 0.15)

    if (ring.current && ringMat.current) {
      const show = pointer.present && (pointer.overScene || grabbing)
      ring.current.visible = show
      ring.current.position.set(px, py, 0.01)
      ring.current.scale.setScalar(R)
      ringMat.current.color.copy(hot)
      const o = active ? 0.7 : 0.22
      ringMat.current.opacity += (o - ringMat.current.opacity) * 0.2
    }

    // Charge ring: fills around the cursor while holding still.
    if (charge.current) {
      charge.current.visible = holdProgress > 0
      charge.current.position.set(px, py, 0.02)
      charge.current.scale.setScalar(H * 0.035)
      chargeGeom.setDrawRange(0, Math.max(2, Math.round(129 * Math.min(1, holdProgress))))
    }

    shockObjs.forEach((o, i) => {
      const s = shockList[i]
      o.visible = !!s
      if (!s) return
      o.position.set(s.x, s.y, 0.015)
      o.scale.setScalar(Math.max(0.001, s.r))
      const m = o.material as THREE.LineBasicMaterial
      m.color.copy(hot).multiplyScalar(2)
      m.opacity = (s.k / (SPRING * H * SHOCK_FORCE)) * 0.9
    })
  })

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0, 10]} fov={40} />
      <color attach="background" args={['#04060a']} />
      <points geometry={sim.geom} material={material} frustumCulled={false} />
      <mesh ref={ring}>
        <ringGeometry args={[0.985, 1, 128]} />
        <meshBasicMaterial ref={ringMat} transparent opacity={0.22} depthWrite={false} toneMapped={false} />
      </mesh>
      <primitive ref={charge} object={chargeObj} />
      {shockObjs.map((o, i) => (
        <primitive key={i} object={o} />
      ))}
      {nodes.map((nd) => {
        const [x, y] = screenToPlane(nd.x, nd.y, vp)
        return <NodeMarker key={nd.id} x={x} y={y} radius={NODE_RADIUS * vp.height} />
      })}
    </>
  )
}
