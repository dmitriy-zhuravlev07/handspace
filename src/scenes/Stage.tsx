import { PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { Component, useEffect, useState, type ReactNode } from 'react'
import { getT, useT } from '../i18n'
import { useApp } from '../state/appStore'
import { setQuality, useQuality, useQualitySettings } from '../state/quality'
import { stats } from '../state/stats'
import { FieldScene } from './FieldScene'
import { LightScene } from './LightScene'
import { NodesScene } from './NodesScene'
import { OrbitScene } from './orbit/OrbitScene'
import { TraceScene } from './TraceScene'

function FpsProbe() {
  useFrame((_, dt) => {
    stats.fps = stats.fps * 0.92 + (1 / Math.max(dt, 1e-3)) * 0.08
  })
  return null
}

/** Dev only: window.__handspace.three = { scene, gl, camera } for console debugging. */
function DevHandle() {
  const three = useThree()
  useEffect(() => {
    const w = window as unknown as { __handspace?: Record<string, unknown> }
    if (w.__handspace) w.__handspace.three = three
  }, [three])
  return null
}

/** Ignore the first seconds: scene setup and shader compilation always dip. */
const SUGGEST_GRACE_MS = 5000
let suggested = false

/**
 * The frame rate stayed low on High: offer Low once per visit rather than switching
 * behind the user's back. The choice stays with the GFX toggle.
 */
function suggestLowQuality() {
  if (suggested || document.hidden || performance.now() < SUGGEST_GRACE_MS) return
  if (useQuality.getState().quality !== 'high') return
  suggested = true
  const t = getT()
  useApp.getState().showToast(t.gfx.suggestText, {
    title: t.gfx.suggestTitle,
    tone: 'info',
    actions: [
      { label: t.gfx.switchLow, primary: true, run: () => setQuality('low') },
      { label: t.gfx.keep, run: () => {} },
    ],
  })
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!c.getContext('webgl2')
  } catch {
    return false
  }
}

const WEBGL = hasWebGL()

function StageFallback({ contextLost = false }: { contextLost?: boolean }) {
  const t = useT()
  return (
    <div className="stage-fallback" data-context-lost={contextLost} role="alert">
      <p>{contextLost ? t.stage.contextLost : t.stage.noWebgl}</p>
    </div>
  )
}

/** Catch renderer and scene initialization errors. */
class StageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(err: unknown) {
    console.error('[handspace] 3D stage failed', err)
  }
  render() {
    return this.state.failed ? <StageFallback /> : this.props.children
  }
}

function ContextMonitor({ setContextLost }: { setContextLost: (lost: boolean) => void }) {
  const canvas = useThree((s) => s.gl.domElement)
  useEffect(() => {
    const onLost = (event: Event) => {
      event.preventDefault() // Allow the browser to restore this context.
      setContextLost(true)
    }
    const onRestored = () => setContextLost(false)
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', onRestored)
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
    }
  }, [canvas, setContextLost])
  return null
}

function Scene() {
  const tab = useApp((s) => s.tab)
  const q = useQualitySettings()
  const [contextLost, setContextLost] = useState(false)
  return (
    <>
      <Canvas
        shadows="percentage"
        dpr={q.dpr}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        // Scenes own their cameras; this one only exists until the first scene mounts.
        camera={{ position: [0, 0, 10], fov: 40 }}
      >
        <ContextMonitor setContextLost={setContextLost} />
        {/* Watches the frame rate; a sustained drop only suggests Low, it never switches. */}
        <PerformanceMonitor onDecline={suggestLowQuality} onFallback={suggestLowQuality} />

        {tab === 'light' && <LightScene />}
        {tab === 'field' && <FieldScene />}
        {tab === 'trace' && <TraceScene />}
        {tab === 'orbit' && <OrbitScene />}
        {tab === 'nodes' && <NodesScene />}

        <EffectComposer multisampling={q.msaa}>
          <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.25} intensity={0.9} radius={0.72} />
          <Vignette offset={0.32} darkness={0.62} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
        <FpsProbe />
        {import.meta.env.DEV && <DevHandle />}
      </Canvas>
      {contextLost && <StageFallback contextLost />}
    </>
  )
}

export function Stage() {
  if (!WEBGL) return <StageFallback />
  return (
    <StageBoundary>
      <Scene />
    </StageBoundary>
  )
}
