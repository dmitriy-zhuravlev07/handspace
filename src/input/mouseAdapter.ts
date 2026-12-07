import { emitGesture, pointer, pointerInput, twoHand } from './pointer'

/**
 * Feeds mouse / pen / touch pointer events into the shared pointer.
 * `sceneEl` is the layer that holds the canvas; anything outside it counts as UI.
 * While a tracked hand owns the pointer, mouse input is ignored (the hand wins).
 *
 * Touch: one finger behaves like a mouse drag; two fingers on the scene pinch-zoom
 * (the same `pinch2` gesture as two tracked hands), and lifting a finger lets go.
 */
export function attachMouse(sceneEl: HTMLElement): () => void {
  const norm = (e: PointerEvent): [number, number] => [
    e.clientX / window.innerWidth,
    e.clientY / window.innerHeight,
  ]
  const isOverScene = (e: PointerEvent) =>
    e.target instanceof Node && sceneEl.contains(e.target)

  /** Lets CSS tell touch screens apart (no hover, no drawn cursor). */
  /** Capture can fail (pointer already gone, synthetic events): never let that break input. */
  const capture = (id: number) => {
    try {
      sceneEl.setPointerCapture(id)
    } catch {
      // Ignore: the pointer still works without capture inside the window.
    }
  }

  const markInput = (e: PointerEvent) => {
    const kind = e.pointerType === 'touch' ? 'touch' : 'mouse'
    if (document.documentElement.dataset.input !== kind) document.documentElement.dataset.input = kind
  }

  // ── Two-finger pinch on touch screens.
  const touches = new Map<number, { x: number; y: number }>()
  let pinchStart = 0
  const touchSpread = () => {
    const [a, b] = [...touches.values()]
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }
  const endPinch = () => {
    if (!twoHand.active) return
    twoHand.active = false
    emitGesture({ type: 'pinch2', phase: 'end', scale: touches.size >= 2 ? touchSpread() / pinchStart : 1 })
  }

  const onMove = (e: PointerEvent) => {
    markInput(e)
    if (pointer.handLock) return
    if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (twoHand.active) {
        emitGesture({ type: 'pinch2', phase: 'move', scale: touchSpread() / pinchStart })
        return
      }
    }
    const [x, y] = norm(e)
    pointerInput.move(x, y, 'mouse', isOverScene(e))
  }

  // Controls that live inside the scene layer (node settings) keep their native behaviour.
  const isControl = (e: PointerEvent) =>
    e.target instanceof Element &&
    !!e.target.closest('button, input, select, textarea, a[href], [role="tab"], [role="radio"]')

  const onDown = (e: PointerEvent) => {
    markInput(e)
    if (e.button !== 0 || pointer.handLock || isControl(e)) return
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (touches.size === 2) {
        // Second finger: whatever the first one was doing becomes a pinch-zoom.
        capture(e.pointerId)
        pointerInput.cancel()
        pinchStart = touchSpread()
        twoHand.active = true
        emitGesture({ type: 'pinch2', phase: 'start', scale: 1 })
        e.preventDefault()
        return
      }
      if (touches.size > 2) return
    }
    const [x, y] = norm(e)
    pointerInput.move(x, y, 'mouse', true)
    pointer.pressTarget = e.target instanceof Element ? e.target : null
    if (pointerInput.down()) {
      capture(e.pointerId)
      e.preventDefault()
    }
  }

  const onUp = (e: PointerEvent) => {
    if (sceneEl.hasPointerCapture(e.pointerId)) sceneEl.releasePointerCapture(e.pointerId)
    if (pointer.handLock) return
    if (e.pointerType === 'touch') {
      const wasPinch = twoHand.active
      endPinch()
      touches.delete(e.pointerId)
      if (wasPinch) {
        // The finger still down after a pinch should not suddenly start a drag.
        return
      }
      pointerInput.up()
      // A lifted finger leaves nothing hovering behind.
      if (!touches.size) pointerInput.leave()
      return
    }
    pointerInput.up()
  }

  const onWheel = (e: WheelEvent) => {
    if (pointer.handLock) return
    e.preventDefault()
    emitGesture({ type: 'wheel', delta: e.deltaY * (e.deltaMode === 1 ? 16 : 1) })
  }

  const onCancel = (e?: Event) => {
    if (e instanceof PointerEvent && e.pointerType === 'touch') {
      endPinch()
      touches.delete(e.pointerId)
    } else if (!e || e.type === 'blur') {
      endPinch()
      touches.clear()
    }
    if (!pointer.handLock) pointerInput.cancel()
  }
  const onLeave = () => {
    if (!pointer.handLock) pointerInput.leave()
  }

  window.addEventListener('pointermove', onMove)
  sceneEl.addEventListener('pointerdown', onDown)
  sceneEl.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)
  window.addEventListener('blur', onCancel)
  document.documentElement.addEventListener('mouseleave', onLeave)

  return () => {
    window.removeEventListener('pointermove', onMove)
    sceneEl.removeEventListener('pointerdown', onDown)
    sceneEl.removeEventListener('wheel', onWheel)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onCancel)
    window.removeEventListener('blur', onCancel)
    document.documentElement.removeEventListener('mouseleave', onLeave)
  }
}
