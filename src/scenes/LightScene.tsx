import { Grid, PerspectiveCamera } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { pointer } from '../input/pointer'
import { useGrab } from '../input/useGrab'
import { LIGHT_DEFAULT, useApp } from '../state/appStore'
import { useQualitySettings } from '../state/quality'

const DEG = Math.PI / 180
const CENTER = new THREE.Vector3(0, 1.0, 0)
const RADIUS = 3.0
const EL_MIN = 10 * DEG
const EL_MAX = 72 * DEG
/** Full screen width of horizontal drag = this many turns around the sculpture. */
const AZ_PER_SCREEN = Math.PI * 2 * 0.85
/** Full screen height of vertical drag = this much elevation change. */
const EL_PER_SCREEN = Math.PI * 0.85

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

function publish(az: number, el: number) {
  const azDeg = (((az / DEG) % 360) + 360) % 360
  useApp.setState({ lightAzimuth: azDeg, lightElevation: el / DEG })
}

function Sculpture() {
  const knot = useRef<THREE.Mesh>(null)
  useFrame((_, dt) => {
    if (knot.current) knot.current.rotation.y += dt * 0.12
  })
  return (
    <group>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.62, 0.7, 0.44, 64]} />
        <meshStandardMaterial color="#151b23" roughness={0.55} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.455, 0]} receiveShadow>
        <cylinderGeometry args={[0.6, 0.6, 0.03, 64]} />
        <meshStandardMaterial color="#2a3542" roughness={0.3} metalness={0.6} />
      </mesh>
      <mesh ref={knot} position={[0, 1.28, 0]} castShadow receiveShadow>
        <torusKnotGeometry args={[0.52, 0.17, 320, 48, 2, 3]} />
        <meshPhysicalMaterial
          color="#d7dee8"
          roughness={0.26}
          metalness={0.12}
          clearcoat={0.7}
          clearcoatRoughness={0.2}
        />
      </mesh>
    </group>
  )
}

export function LightScene() {
  const color = useApp((s) => s.lightColor)
  const intensity = useApp((s) => s.lightIntensity)
  const resetToken = useApp((s) => s.lightResetToken)
  const { shadowMap } = useQualitySettings()

  // Start from the last published position, so the light stays put between tab switches.
  const target = useRef<{ az: number; el: number }>(null!)
  if (!target.current) {
    const s = useApp.getState()
    target.current = { az: s.lightAzimuth * DEG, el: s.lightElevation * DEG }
  }
  const current = useRef({ ...target.current })

  const light = useRef<THREE.SpotLight>(null)
  const orb = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Mesh>(null)
  const ringMat = useRef<THREE.MeshBasicMaterial>(null)
  const beam = useRef<THREE.Line>(null)

  // three.js allocates the shadow map once; drop it so a new size takes effect.
  useEffect(() => {
    const l = light.current
    if (!l?.shadow.map) return
    l.shadow.map.dispose()
    l.shadow.map = null
  }, [shadowMap])

  const firstReset = useRef(resetToken)
  useEffect(() => {
    if (resetToken === firstReset.current) return
    target.current.az = LIGHT_DEFAULT.azimuth * DEG
    target.current.el = LIGHT_DEFAULT.elevation * DEG
  }, [resetToken])

  useGrab({
    move: (e) => {
      const t = target.current
      t.az += e.dx * AZ_PER_SCREEN
      t.el = clamp(t.el - e.dy * EL_PER_SCREEN, EL_MIN, EL_MAX)
      publish(t.az, t.el)
    },
    // end / cancel: nothing to do, the light simply stays where it is.
  })

  const orbColor = useMemo(() => new THREE.Color(color).multiplyScalar(9), [color])
  const beamGeom = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3))
    return g
  }, [])
  const beamMat = useMemo(
    () =>
      new THREE.LineDashedMaterial({
        color: '#7ff3ff',
        dashSize: 0.08,
        gapSize: 0.08,
        transparent: true,
        opacity: 0.35,
      }),
    [],
  )
  const beamObj = useMemo(() => new THREE.Line(beamGeom, beamMat), [beamGeom, beamMat])
  useEffect(
    () => () => {
      beamGeom.dispose()
      beamMat.dispose()
    },
    [beamGeom, beamMat],
  )

  const pos = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, dt) => {
    const t = target.current
    const c = current.current
    const k = 1 - Math.exp(-dt * 14)
    c.az += (t.az - c.az) * k
    c.el += (t.el - c.el) * k

    const cosE = Math.cos(c.el)
    pos.set(
      CENTER.x + RADIUS * cosE * Math.sin(c.az),
      CENTER.y + RADIUS * Math.sin(c.el),
      CENTER.z + RADIUS * cosE * Math.cos(c.az),
    )

    const grabbing = pointer.phase === 'grab'

    if (light.current) {
      light.current.position.copy(pos)
      light.current.target.position.copy(CENTER)
      light.current.target.updateMatrixWorld()
    }
    if (orb.current) {
      orb.current.position.copy(pos)
      const s = orb.current.scale.x
      orb.current.scale.setScalar(s + ((grabbing ? 1.35 : 1) - s) * k)
    }
    if (ring.current && ringMat.current) {
      ring.current.position.set(CENTER.x, pos.y, CENTER.z)
      ring.current.scale.setScalar(RADIUS * cosE)
      const o = grabbing ? 0.55 : 0.16
      ringMat.current.opacity += (o - ringMat.current.opacity) * k
    }
    const line = beam.current
    if (line) {
      const p = line.geometry.attributes.position as THREE.BufferAttribute
      p.setXYZ(0, pos.x, pos.y, pos.z)
      p.setXYZ(1, CENTER.x, CENTER.y, CENTER.z)
      p.needsUpdate = true
      line.computeLineDistances()
      beamMat.opacity = grabbing ? 0.55 : 0.22
    }
  })

  return (
    <>
      <PerspectiveCamera
        makeDefault
        position={[0, 3.1, 8.8]}
        fov={38}
        onUpdate={(c) => c.lookAt(0, 1.25, 0)}
      />
      <color attach="background" args={['#05070b']} />
      <fog attach="fog" args={['#05070b', 9, 24]} />

      <hemisphereLight args={['#9fb8d0', '#05070b', 0.28]} />
      <spotLight
        ref={light}
        color={color}
        intensity={intensity * 42}
        angle={0.62}
        penumbra={0.75}
        decay={1.6}
        castShadow
        shadow-mapSize={[shadowMap, shadowMap]}
        shadow-radius={5}
        shadow-bias={-0.0002}
        shadow-normalBias={0.025}
        shadow-camera-near={0.5}
        shadow-camera-far={14}
      />

      <mesh ref={orb}>
        <sphereGeometry args={[0.085, 32, 16]} />
        <meshBasicMaterial color={orbColor} toneMapped={false} />
      </mesh>
      <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1, 0.0035, 8, 160]} />
        <meshBasicMaterial ref={ringMat} color="#7ff3ff" transparent opacity={0.16} depthWrite={false} />
      </mesh>
      <primitive ref={beam} object={beamObj} />

      <Sculpture />

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#1b232d" roughness={0.82} metalness={0} />
      </mesh>
      <Grid
        position={[0, 0.002, 0]}
        args={[30, 30]}
        cellSize={0.5}
        cellThickness={0.6}
        cellColor="#16222c"
        sectionSize={2.5}
        sectionThickness={1}
        sectionColor="#1f4a5e"
        fadeDistance={17}
        fadeStrength={1.6}
        infiniteGrid
      />
    </>
  )
}
