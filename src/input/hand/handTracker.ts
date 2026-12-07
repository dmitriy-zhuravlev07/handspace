import type { HandLandmarker, HandLandmarkerOptions } from '@mediapipe/tasks-vision'
import { onHandsFrame, resetHand } from './handAdapter'
import { setHand } from './handStore'

/**
 * Runs MediaPipe HandLandmarker on the camera stream, in the browser.
 * The library (~150 KB) and its WASM/model files are loaded only when the camera is
 * turned on; everything is served from this site (public/mediapipe, public/models).
 */

const BASE = import.meta.env.BASE_URL
const WASM_PATH = `${BASE}mediapipe/wasm`
const MODEL_PATH = `${BASE}models/hand_landmarker.task`

const OPTIONS: Omit<HandLandmarkerOptions, 'baseOptions'> = {
  runningMode: 'VIDEO',
  numHands: 1,
  // Slightly permissive: a hand turned sideways scores lower but should not be dropped.
  minHandDetectionConfidence: 0.5,
  minHandPresenceConfidence: 0.4,
  minTrackingConfidence: 0.4,
}

let landmarker: HandLandmarker | null = null
/** Hands to track: two only where a scene uses two-hand gestures (it costs more). */
let numHands = 1
let loading: Promise<HandLandmarker> | null = null
let video: HTMLVideoElement | null = null
let raf = 0
let lastVideoTime = -1

async function createLandmarker(): Promise<HandLandmarker> {
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH)
  try {
    return await HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' },
      ...OPTIONS,
      numHands,
    })
  } catch {
    // No usable WebGL for the GPU delegate: the CPU path is slower but works everywhere.
    return HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'CPU' },
      ...OPTIONS,
      numHands,
    })
  }
}

/** Loads the model once; later calls reuse it. */
export function loadHandLandmarker(): Promise<HandLandmarker> {
  if (landmarker) return Promise.resolve(landmarker)
  loading ??= createLandmarker().then(
    (lm) => (landmarker = lm),
    (err) => {
      loading = null
      throw err
    },
  )
  return loading
}

export function setNumHands(n: 1 | 2) {
  if (n === numHands) return
  numHands = n
  landmarker?.setOptions({ numHands: n }).catch(() => {})
}

export async function startTracking(stream: MediaStream): Promise<void> {
  stopTracking()
  setHand({ tracker: 'loading' })

  // A private, invisible video element: the preview in the dock is just for the user.
  const v = document.createElement('video')
  v.muted = true
  v.playsInline = true
  v.srcObject = stream
  v.setAttribute('aria-hidden', 'true')
  Object.assign(v.style, {
    position: 'fixed',
    width: '1px',
    height: '1px',
    opacity: '0',
    pointerEvents: 'none',
    left: '0',
    top: '0',
  })
  document.body.appendChild(v)
  video = v

  try {
    await v.play()
    const lm = await loadHandLandmarker()
    if (video !== v) return // stopped while loading
    setHand({ tracker: 'running' })
    loop(lm, v)
  } catch (err) {
    if (video === v) {
      stopTracking()
      setHand({ tracker: 'error' })
    }
    throw err
  }
}

function loop(lm: HandLandmarker, v: HTMLVideoElement) {
  const step = () => {
    if (video !== v) return
    // Only run the model when the camera produced a new frame.
    if (v.readyState >= 2 && v.currentTime !== lastVideoTime) {
      lastVideoTime = v.currentTime
      const now = performance.now()
      const result = lm.detectForVideo(v, now)
      const aspect = v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 4 / 3
      onHandsFrame(
        result.landmarks.map((landmarks, i) => ({ landmarks, world: result.worldLandmarks[i] ?? null })),
        now,
        aspect,
      )
    }
    raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
}

export function stopTracking() {
  cancelAnimationFrame(raf)
  if (video) {
    video.srcObject = null
    video.remove()
    video = null
  }
  lastVideoTime = -1
  resetHand()
  setHand({ tracker: 'idle' })
}
