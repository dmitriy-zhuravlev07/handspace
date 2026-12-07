import { PerspectiveCamera } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { graphOut } from '../graph/engine'
import { currentLayout, useGraph } from '../graph/graphStore'
import { PALETTES } from '../graph/nodeTypes'
import { useQualitySettings } from '../state/quality'

/**
 * The reactor behind the node editor: a shell of particles whose shape, spin and colour
 * are driven by the graph's Force and Color outputs. All motion is computed on the GPU;
 * the CPU only eases a handful of uniforms.
 */

const vertexShader = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uRadius;
  uniform float uTwist;
  uniform float uJitter;
  uniform float uSize;
  uniform float uDpr;
  varying float vMix;
  varying float vDepth;
  mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
  void main() {
    // Inner particles spin faster than outer ones: a soft differential vortex.
    float shell = length(position);
    vec3 p = rotY(uTwist * (1.6 - shell) + aSeed * 0.2) * position;
    float wob = sin(uTime * 1.7 + aSeed * 40.0) * uJitter;
    p *= uRadius * (1.0 + wob);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vDepth = clamp((p.z / max(uRadius, 0.001)) * 0.5 + 0.5, 0.0, 1.0);
    vMix = fract(aSeed * 7.31 + uTime * 0.03);
    gl_PointSize = uSize * uDpr * (0.6 + vDepth) * (10.0 / -mv.z);
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uColA;
  uniform vec3 uColB;
  uniform float uBright;
  varying float vMix;
  varying float vDepth;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.06, d);
    vec3 col = mix(uColA, uColB, smoothstep(0.2, 0.8, vMix));
    gl_FragColor = vec4(col * uBright * (0.35 + vDepth * 0.9), a * (0.35 + vDepth * 0.65));
  }
`

const BASE = {
  colA: new THREE.Color('#5ef2ff'),
  colB: new THREE.Color('#3f6fa0'),
}

export function NodesScene() {
  const { particles } = useQualitySettings()
  const dpr = useThree((s) => s.viewport.dpr)
  const vpH = useThree((s) => s.viewport.height)
  // A compact orb: fewer, finer particles read as a defined shape rather than noise.
  const count = Math.round(particles * 0.2)

  const geom = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      // Points on a thick spherical shell (radius 0.75..1.05).
      const u = Math.random() * 2 - 1
      const a = Math.random() * Math.PI * 2
      const s = Math.sqrt(1 - u * u)
      const r = 0.75 + Math.pow(Math.random(), 0.6) * 0.3
      pos.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3)
      seed[i] = Math.random()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return g
  }, [count])
  useEffect(() => () => geom.dispose(), [geom])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uRadius: { value: 1 },
          uTwist: { value: 0 },
          uJitter: { value: 0 },
          uSize: { value: 1.9 },
          uDpr: { value: 1 },
          uColA: { value: BASE.colA.clone() },
          uColB: { value: BASE.colB.clone() },
          uBright: { value: 1 },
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

  const points = useRef<THREE.Points>(null)
  const state = useRef({ radius: 1, twist: 0, spin: 0.15, jitter: 0, bright: 1 })
  const target = useMemo(() => ({ a: new THREE.Color(), b: new THREE.Color() }), [])

  useFrame((s, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30)
    const u = material.uniforms
    const st = state.current
    const { reactor } = currentLayout()
    const base = reactor.r * (vpH / window.innerHeight)
    const f = graphOut.force
    const k = 1 - Math.exp(-dt * 6)

    // Force output: attract squeezes the shell, repel swells and shakes it, swirl spins it.
    let wantR = 1
    let wantSpin = 0.15
    let wantJitter = 0.01
    // Repel stays inside the frame ring (r 96 → ~134 of 136).
    if (graphOut.mode === 0) {
      wantR = 1 - f * 0.45
      wantSpin = 0.15 + f * 0.4
    } else if (graphOut.mode === 1) {
      wantR = 1 + f * 0.3
      wantJitter = 0.01 + f * 0.08
    } else {
      wantR = 1 - f * 0.12
      wantSpin = 0.15 + f * 3.2
    }
    st.radius += (wantR - st.radius) * k
    st.spin += (wantSpin - st.spin) * k
    st.jitter += (wantJitter - st.jitter) * k
    st.twist += st.spin * dt

    // Color output: blend the palette by the signal; brightness follows the strongest signal.
    const [ca, cb] = graphOut.color >= 0 ? PALETTES[graphOut.palette] : ['#5ef2ff', '#3f6fa0']
    target.a.set(ca)
    target.b.set(cb)
    const c = graphOut.color >= 0 ? graphOut.color : 0
    target.b.lerp(target.a, 1 - c)
    ;(u.uColA.value as THREE.Color).lerp(target.a, k)
    ;(u.uColB.value as THREE.Color).lerp(target.b, k)
    const wantBright = 0.75 + Math.max(f, c) * 1.1
    st.bright += (wantBright - st.bright) * k

    u.uTime.value = s.clock.elapsedTime
    u.uRadius.value = base * st.radius
    u.uTwist.value = st.twist
    u.uJitter.value = st.jitter
    u.uBright.value = st.bright

    // The reactor and its frame pan and zoom with the graph.
    const view = useGraph.getState().view
    const pxToWorld = vpH / window.innerHeight
    points.current?.position.set(
      (view.x + reactor.x * view.zoom) * pxToWorld,
      -(view.y + reactor.y * view.zoom) * pxToWorld,
      0,
    )
    points.current?.scale.setScalar(view.zoom)
  })

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0, 10]} fov={40} />
      <color attach="background" args={['#030509']} />
      <points ref={points} geometry={geom} material={material} frustumCulled={false} />
    </>
  )
}
