import { useEffect, useRef, type CSSProperties } from 'react'
import { getT, useT } from '../i18n'
import { ACTIVE_ZONE, handFrame, useHand } from '../input/hand/handStore'
import { loadHandLandmarker, startTracking, stopTracking } from '../input/hand/handTracker'
import { pointer } from '../input/pointer'
import { useApp } from '../state/appStore'
import { Glass } from './Glass'
import { PHONE_QUERY, useMedia } from './useMedia'

/**
 * Camera permission, preview and hand-tracking status. The video is processed in the
 * browser; if the camera is refused or tracking fails, every scene keeps working with the mouse.
 */
async function enableCamera() {
  const { showToast } = useApp.getState()
  const t = getT()
  if (!navigator.mediaDevices?.getUserMedia) {
    useApp.setState({ cameraStatus: 'unavailable' })
    showToast(t.camera.toastUnsupported)
    return
  }
  useApp.setState({ cameraStatus: 'requesting' })
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      audio: false,
    })
  } catch (err) {
    const name = err instanceof DOMException ? err.name : ''
    const denied = name === 'NotAllowedError' || name === 'SecurityError'
    useApp.setState({ cameraStatus: denied ? 'denied' : 'unavailable', cameraStream: null })
    showToast(denied ? t.camera.toastDenied : t.camera.toastMissing)
    return
  }
  useApp.setState({ cameraStatus: 'on', cameraStream: stream })
  startTracking(stream).catch((err) => {
    if (useApp.getState().cameraStream !== stream) return
    console.error('[handspace] hand tracking failed', err)
    showToast(getT().camera.toastTracking)
  })
}

function warmUpTracking() {
  loadHandLandmarker().catch(() => {
    // Ignored here: a real failure is reported when the camera is actually enabled.
  })
}

function disableCamera(status: 'off' | 'unavailable' = 'off') {
  const { cameraStream } = useApp.getState()
  stopTracking()
  cameraStream?.getTracks().forEach((track) => track.stop())
  useApp.setState({ cameraStatus: status, cameraStream: null })
}

const CameraIcon = ({ off = false }: { off?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="2.5" y="6" width="13" height="12" rx="3.5" stroke="currentColor" strokeWidth="1.5" />
    <path d="M15.5 10.5 21 7.5v9l-5.5-3" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <circle cx="9" cy="12" r="2" stroke="currentColor" strokeWidth="1.5" />
    {off && <path d="M3 3l18 18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />}
  </svg>
)

/** Open hand with thumb and index about to meet: the pinch gesture. */
const HandIcon = () => (
  <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path
      d="M11 17V8.5a1.8 1.8 0 0 1 3.6 0V15M14.6 14V6.8a1.8 1.8 0 0 1 3.6 0V14M18.2 14.5V8.6a1.8 1.8 0 0 1 3.6 0v9.6c0 5-3.2 8.3-7.4 8.3-3.2 0-5.2-1.6-6.8-4.3l-2.5-4.3a1.7 1.7 0 0 1 2.9-1.8L11 19"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="25.5" cy="6.5" r="1.6" fill="currentColor" />
    <path d="M23 4l-1.2-1.2M28 4l1.2-1.2M25.5 2.6V1" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
)

const BONES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
]

/** Draws the active zone and the tracked hand over the (mirrored) preview. */
function HandOverlay() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let raf = 0
    let drawn = -1
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const canvas = ref.current
      if (!canvas || drawn === handFrame.version) return
      drawn = handFrame.version
      const dpr = window.devicePixelRatio || 1
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr)
      if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr)
      const ctx = canvas.getContext('2d')!
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      // Active zone: the part of the frame that covers the whole screen.
      ctx.setLineDash([3, 4])
      ctx.strokeStyle = 'rgba(125, 249, 255, 0.35)'
      ctx.lineWidth = 1
      ctx.strokeRect(
        ACTIVE_ZONE.x0 * w,
        ACTIVE_ZONE.y0 * h,
        (ACTIVE_ZONE.x1 - ACTIVE_ZONE.x0) * w,
        (ACTIVE_ZONE.y1 - ACTIVE_ZONE.y0) * h,
      )
      ctx.setLineDash([])

      const lm = handFrame.landmarks
      if (!lm) return
      const px = (i: number) => (1 - lm[i].x) * w // mirrored, like the preview
      const py = (i: number) => lm[i].y * h

      ctx.strokeStyle = 'rgba(125, 249, 255, 0.75)'
      ctx.lineWidth = 1.4
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (const [a, b] of BONES) {
        ctx.moveTo(px(a), py(a))
        ctx.lineTo(px(b), py(b))
      }
      ctx.stroke()

      ctx.fillStyle = '#eafcff'
      for (let i = 0; i < lm.length; i++) {
        ctx.beginPath()
        ctx.arc(px(i), py(i), 1.6, 0, Math.PI * 2)
        ctx.fill()
      }

      // Pinch link between thumb and index tips: amber when open, cyan when closed.
      const p = pointer.pinch
      ctx.strokeStyle = p > 0.95 ? '#7df9ff' : `rgba(255, 191, 110, ${0.35 + p * 0.6})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(px(4), py(4))
      ctx.lineTo(px(8), py(8))
      ctx.stroke()
      for (const i of [4, 8]) {
        ctx.beginPath()
        ctx.arc(px(i), py(i), 3.4, 0, Math.PI * 2)
        ctx.fillStyle = p > 0.95 ? '#7df9ff' : '#ffbf6e'
        ctx.fill()
      }

      // The cursor point: what the screen cursor follows, between thumb and index.
      const a = handFrame.anchor
      if (a) {
        const ax = (1 - a.x) * w
        const ay = a.y * h
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 1.3
        ctx.beginPath()
        ctx.arc(ax, ay, 6, 0, Math.PI * 2)
        ctx.moveTo(ax - 10, ay)
        ctx.lineTo(ax - 7.5, ay)
        ctx.moveTo(ax + 7.5, ay)
        ctx.lineTo(ax + 10, ay)
        ctx.moveTo(ax, ay - 10)
        ctx.lineTo(ax, ay - 7.5)
        ctx.moveTo(ax, ay + 7.5)
        ctx.lineTo(ax, ay + 10)
        ctx.stroke()
      }
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])

  return <canvas ref={ref} className="vf-overlay" aria-hidden="true" />
}

export function CameraDock() {
  const t = useT()
  const phone = useMedia(PHONE_QUERY)
  const status = useApp((s) => s.cameraStatus)
  const stream = useApp((s) => s.cameraStream)
  const tracker = useHand((s) => s.tracker)
  const visible = useHand((s) => s.visible)
  const pinching = useHand((s) => s.pinching)
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    v.srcObject = stream
    if (stream) v.play().catch(() => {})
  }, [stream])

  useEffect(() => {
    if (!stream) return
    const tracks = stream.getVideoTracks()
    const onEnded = () => {
      if (useApp.getState().cameraStream !== stream) return
      disableCamera('unavailable')
      useApp.getState().showToast(getT().camera.toastEnded)
    }
    tracks.forEach((track) => track.addEventListener('ended', onEnded))
    if (tracks.every((track) => track.readyState === 'ended')) onEnded()
    return () => tracks.forEach((track) => track.removeEventListener('ended', onEnded))
  }, [stream])

  const blocked = status === 'denied' || status === 'unavailable'
  const enableLabel = status === 'requesting' ? t.camera.waiting : blocked ? t.camera.retry : t.camera.enable
  let badge: { text: string; on?: boolean; tone?: 'warn' | 'accent' }
  if (status === 'on') {
    if (tracker === 'loading') badge = { text: t.camera.loading, tone: 'accent' }
    else if (tracker === 'error') badge = { text: t.camera.trackingOff, tone: 'warn' }
    else if (!visible) badge = { text: t.camera.noHand, tone: 'warn' }
    else badge = { text: pinching ? t.camera.pinch : t.camera.hand, on: true }
  } else if (blocked) {
    badge = { text: status === 'denied' ? t.camera.blocked : t.camera.missing, tone: 'warn' }
  } else {
    badge = { text: t.camera.mouseMode }
  }

  return (
    <Glass
      as="section"
      className="camera-dock rise"
      data-status={status}
      // Corners stay concentric with what sits inside: 28 = 18 + 10px padding on wide
      // screens, 24 = 20 + 4px on phones (the round button is 40px, so radius 20 too).
      radius={phone ? 24 : 28}
      bezel={20}
      refraction={40}
      frost={8}
      style={{ '--d': '0.22s' } as CSSProperties}
      aria-label={t.camera.aria}
    >
      <div className="viewfinder" data-hand={status === 'on' && visible} data-pinch={pinching}>
        <video ref={videoRef} muted playsInline hidden={status !== 'on'} />
        <div className="vf-grid" />
        {status === 'on' && tracker === 'running' && <HandOverlay />}
        {status === 'on' && tracker === 'loading' && <div className="vf-scan" />}
        {status === 'on' && tracker === 'running' && !visible && (
          <div className="vf-prompt">{t.camera.showHand}</div>
        )}
        {status !== 'on' && (
          <div className="vf-empty">
            <HandIcon />
            {blocked ? t.camera.emptyBlocked : t.camera.emptyOff}
          </div>
        )}
        <span className="vf-corner" data-c="tl" />
        <span className="vf-corner" data-c="tr" />
        <span className="vf-corner" data-c="bl" />
        <span className="vf-corner" data-c="br" />
        <div className="vf-badge" role="status">
          <span className="dot" data-on={badge.on ?? false} data-tone={badge.tone} />
          {badge.text}
        </div>
      </div>
      {status === 'on' ? (
        <button type="button" className="btn btn-ghost" onClick={() => disableCamera()} aria-label={t.camera.turnOff}>
          <CameraIcon off />
          <span className="btn-label">{t.camera.turnOff}</span>
        </button>
      ) : (
        <button
          type="button"
          className="btn btn-accent"
          disabled={status === 'requesting'}
          aria-label={enableLabel}
          onClick={enableCamera}
          // Intent to use the camera: start fetching the tracker while the user reaches for the click.
          onPointerEnter={warmUpTracking}
          onFocus={warmUpTracking}
        >
          <CameraIcon />
          <span className="btn-label">{enableLabel}</span>
        </button>
      )}
    </Glass>
  )
}
