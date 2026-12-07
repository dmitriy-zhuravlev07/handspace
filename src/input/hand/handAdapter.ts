import { emitGesture, pointer, pointerInput, secondPointer, twoHand } from '../pointer'
import { ACTIVE_ZONE, handFrame, setHand, type Landmark } from './handStore'
import { OneEuro } from './oneEuro'

/**
 * Turns hand landmarks into the shared pointer.
 *
 *  NO_HAND ──hand appears──▶ HOVER (armed if the fingers are open, disarmed if not)
 *  HOVER(armed) ──pinch over scene──▶ SCENE grab ──open──▶ HOVER          [grabEnd]
 *  HOVER(armed) ──pinch on a control──▶ pressed (buttons fire at once, sliders drag)
 *  any ──no hand for LOST_GRACE_MS──▶ NO_HAND                              [cancel]
 *
 * A pinch is consumed by one action; the fingers must open before the next one.
 * Near a control, the cursor is gently pulled toward it ("magnet") and pinches go to that
 * control, so small targets are easy to hit without trapping the cursor.
 */

// ─── Pinch ────────────────────────────────────────────────────────────────
/** Thumb–index distance divided by palm length, measured in 3D (world landmarks). */
const PINCH_ON = 0.34
const PINCH_OFF = 0.52
/** Ratio at which the cursor shows no pinch progress at all. */
const PINCH_OPEN = 1.15
/** Frames a pinch change must persist before it counts. */
const CONFIRM_FRAMES = 2
/** A hand missing for less than this is treated as a dropped frame. */
const LOST_GRACE_MS = 260

// ─── Cursor anchor ────────────────────────────────────────────────────────
/**
 * The cursor sits between thumb and index. Fingertips move when pinching, so the anchor
 * mixes the tips with the knuckles (thumb MCP, index MCP), which barely move.
 */
const TIP_WEIGHT = 0.55
/**
 * Finger closure (0..1) at which the cursor stops following the fingertips and starts
 * riding on the knuckles alone, fully by FREEZE_FULL. Keeps a pinch from dragging the
 * cursor off its target.
 */
const FREEZE_FROM = 0.35
const FREEZE_FULL = 0.6

// ─── Magnet ───────────────────────────────────────────────────────────────
/** px: a control within this distance captures the cursor. */
const SNAP_RADIUS = 28
/** px: a captured cursor stays until it is this far away (hysteresis). */
const SNAP_RELEASE = 40
/** px: bias that keeps the current control when two are equally close. */
const SNAP_STICKY = 4
/** Extra pull toward the centre of compact controls (0..1). */
const SNAP_CENTER_PULL = 0.2
/**
 * How far the drawn cursor moves toward the control (0..1). It is a gentle pull, not a
 * lock: the cursor keeps following the hand, so leaving a control is never a fight.
 * The pull fades out with distance, reaching 0 at SNAP_RELEASE.
 */
const SNAP_STRENGTH = 0.55
/** Per-frame easing of the displayed cursor while snapping in or out. */
const SNAP_EASE = 0.45

/** Per-frame smoothing of the pinch ratio (0..1, higher = more responsive). */
const PINCH_SMOOTH = 0.65

// ─── Secondary tap: thumb to middle finger ────────────────────────────────
const ALT_ON = 0.36
const ALT_OFF = 0.56
/**
 * The middle fingertip must be clearly closer to the thumb than the index tip is, so a
 * regular pinch with bunched fingers never counts as a secondary tap (and vice versa).
 */
const ALT_DOMINANCE = 0.68

/**
 * Thumb–index gap relative to palm size, from 3D (world) points. The palm size is the mean
 * of four bone-rigid spans (wrist→index, wrist→middle, wrist→pinky, index→pinky knuckles),
 * so it stays steady when the hand turns sideways and any single span foreshortens.
 */
function measurePinch(landmarks: Landmark[], world: Landmark[] | null, aspect: number) {
  return measureFingers(landmarks, world, aspect).index
}

/** Thumb→index and thumb→middle gaps, both relative to palm size. */
function measureFingers(landmarks: Landmark[], world: Landmark[] | null, aspect: number) {
  const w = world ?? landmarks.map((p) => ({ x: p.x * aspect, y: p.y, z: p.z * aspect }))
  const palm = (dist3(w[0], w[5]) + dist3(w[0], w[9]) + dist3(w[0], w[17]) + dist3(w[5], w[17])) / 4 || 1e-3
  return { index: dist3(w[4], w[8]) / palm, middle: dist3(w[4], w[12]) / palm }
}

const INTERACTIVE = 'button, [role="tab"], [role="radio"], input[type="range"], a[href], [data-magnet]'

/**
 * Scene elements that attract the cursor like controls (e.g. node ports) but whose pinch
 * is a scene grab (drag a wire), not a click.
 */
const isSceneMagnet = (el: HTMLElement) => el.hasAttribute('data-magnet')

type Mode = 'none' | 'hover' | 'scene' | 'ui'
type Point = { x: number; y: number }

let sceneEl: HTMLElement | null = null
let mode: Mode = 'none'
let armed = true
let pinched = false
let onCount = 0
let offCount = 0
let lostTimer = 0
let uiTarget: HTMLElement | null = null
let hoverEl: HTMLElement | null = null
let magnet: HTMLElement | null = null
let anchor: Point | null = null
/** Fingertip offset from the knuckles, captured while the hand is open. */
let tipOffset: Point | null = null
let ratioEma = 1
let altEma = 1
let altOn = false
let altCount = 0
/** The middle finger must leave the thumb before the next secondary tap. */
let altArmed = true
/** Cursor position (screen fractions) just before the thumb started moving to the middle finger. */
let altOrigin: Point | null = null
/**
 * px: where the drawn cursor sat relative to the raw hand position when a scene grab
 * began (the magnet had pulled it onto a port). It eases to zero instead of jumping.
 */
let grabOffset: Point = { x: 0, y: 0 }
/** Per-frame decay of grabOffset (0..1, lower = faster). */
const GRAB_OFFSET_DECAY = 0.86
let display: Point | null = null
let easing = false
const fx = new OneEuro(0.9, 3.5)
const fy = new OneEuro(0.9, 3.5)

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const clamp01 = (v: number) => clamp(v, 0, 1)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}
const dist3 = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

export function attachHand(el: HTMLElement) {
  sceneEl = el
}

function isRange(el: HTMLElement | null): el is HTMLInputElement {
  return el instanceof HTMLInputElement && el.type === 'range'
}

function usable(el: HTMLElement): boolean {
  return (
    !el.matches(':disabled') &&
    el.getAttribute('aria-disabled') !== 'true' &&
    !el.closest('[inert]')
  )
}

/** Distance from a point to a rectangle (0 inside). */
function rectDistance(x: number, y: number, r: DOMRect) {
  const dx = Math.max(r.left - x, 0, x - r.right)
  const dy = Math.max(r.top - y, 0, y - r.bottom)
  return Math.hypot(dx, dy)
}

/** The control that should capture the cursor at raw position (x, y), if any. */
function findMagnet(x: number, y: number): HTMLElement | null {
  let best: HTMLElement | null = null
  let bestScore = Infinity
  for (const el of document.querySelectorAll<HTMLElement>(INTERACTIVE)) {
    if (!usable(el)) continue
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) continue
    const d = rectDistance(x, y, r)
    // The hand is right over a control: it wins outright, so neighbours never fight.
    if (d === 0) return el
    const current = el === magnet
    if (d > (current ? SNAP_RELEASE : SNAP_RADIUS)) continue
    const score = current ? d - SNAP_STICKY : d
    if (score < bestScore) {
      best = el
      bestScore = score
    }
  }
  return best
}

/** Where the cursor rests on a captured control. */
function snapPoint(el: HTMLElement, x: number, y: number): Point {
  const r = el.getBoundingClientRect()
  const cy = r.top + r.height / 2
  // Sliders: lock to the track, keep the hand's horizontal position for dragging.
  if (isRange(el)) return { x: clamp(x, r.left, r.right), y: cy }
  const inset = Math.min(14, r.width / 4, r.height / 4)
  let sx = clamp(x, r.left + inset, r.right - inset)
  let sy = clamp(y, r.top + inset, r.bottom - inset)
  sy = lerp(sy, cy, SNAP_CENTER_PULL)
  // Compact controls (tabs, swatches, segments) are also centred horizontally.
  if (r.width < 170) sx = lerp(sx, r.left + r.width / 2, SNAP_CENTER_PULL)
  return { x: sx, y: sy }
}

function setHover(el: HTMLElement | null) {
  if (hoverEl === el) return
  hoverEl?.classList.remove('hand-hover')
  el?.classList.add('hand-hover')
  hoverEl = el
}

const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set

/** Drag a range input with the hand: value follows the cursor across the track. */
function updateRange(input: HTMLInputElement, px: number) {
  const r = input.getBoundingClientRect()
  const min = Number(input.min || 0)
  const max = Number(input.max || 100)
  const step = Number(input.step || 1)
  const raw = min + clamp01((px - r.left) / r.width) * (max - min)
  const v = clamp(Math.round(raw / step) * step, min, max)
  if (Number(input.value) === v) return
  valueSetter?.call(input, String(v))
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function endUiPress() {
  uiTarget?.classList.remove('hand-press')
  uiTarget = null
}

function handLost() {
  lostTimer = 0
  lastPrimary = null
  dropSecond()
  if (mode === 'scene') pointerInput.cancel()
  endUiPress()
  mode = 'none'
  pinched = false
  armed = true
  onCount = offCount = 0
  altOn = false
  altArmed = true
  altCount = 0
  fx.reset()
  fy.reset()
  anchor = null
  tipOffset = null
  display = null
  magnet = null
  easing = false
  setHover(null)
  pointer.pinch = 0
  pointer.handLock = false
  pointerInput.leave()
  handFrame.landmarks = null
  handFrame.anchor = null
  handFrame.version++
  setHand({ visible: false, pinching: false, disarmed: false, alt: false })
}

/**
 * Called for every processed camera frame. `landmarks` are image-normalised (0..1),
 * `world` are metric 3D points used for the pinch; null when no hand is found.
 */
function processPrimary(
  landmarks: Landmark[] | null,
  world: Landmark[] | null,
  timeMs: number,
  aspect: number,
) {
  if (!landmarks) {
    if (mode !== 'none' && !lostTimer) lostTimer = window.setTimeout(handLost, LOST_GRACE_MS)
    return
  }
  if (lostTimer) {
    window.clearTimeout(lostTimer)
    lostTimer = 0
  }

  // ── Pinch, from 3D points: unaffected by hand tilt or distance to the camera.
  const fingers = measureFingers(landmarks, world, aspect)
  const raw = fingers.index
  ratioEma = mode === 'none' ? raw : lerp(ratioEma, raw, PINCH_SMOOTH)
  altEma = mode === 'none' ? fingers.middle : lerp(altEma, fingers.middle, PINCH_SMOOTH)
  const ratio = ratioEma
  // Thumb on the middle finger: the index pinch is not what the hand is doing.
  const altDominant = altEma < ALT_ON && altEma < ratio * ALT_DOMINANCE
  const strength = clamp01(1 - (ratio - PINCH_ON) / (PINCH_OPEN - PINCH_ON))

  if (mode === 'none') {
    // Decide from the raw distance, not the confirmed state (that needs a few frames):
    // a hand that enters pinched, or half-closed, must open fully before it can act.
    pinched = ratio < PINCH_ON
    armed = ratio >= PINCH_OFF
    onCount = offCount = 0
    altArmed = altEma >= ALT_OFF
    altOn = !altArmed
  } else if (!pinched) {
    onCount = ratio < PINCH_ON && !altDominant ? onCount + 1 : 0
    if (onCount >= CONFIRM_FRAMES) {
      pinched = true
      onCount = 0
    }
  } else {
    offCount = ratio > PINCH_OFF ? offCount + 1 : 0
    if (offCount >= CONFIRM_FRAMES) {
      pinched = false
      offCount = 0
    }
  }

  // ── Anchor between thumb and index. Closing the fingers moves the tips a lot but the
  // knuckles hardly at all, so as a pinch forms the cursor rides on the knuckles with the
  // tip offset frozen from the open hand: hand movement is followed, finger travel is not.
  const tip = { x: (landmarks[4].x + landmarks[8].x) / 2, y: (landmarks[4].y + landmarks[8].y) / 2 }
  const knuckle = { x: (landmarks[2].x + landmarks[5].x) / 2, y: (landmarks[2].y + landmarks[5].y) / 2 }
  const live = { x: (tip.x - knuckle.x) * TIP_WEIGHT, y: (tip.y - knuckle.y) * TIP_WEIGHT }
  // Thumb travelling to the middle finger (secondary tap) counts as closing too.
  const altStrength = clamp01(1 - (altEma - ALT_ON) / (PINCH_OPEN - ALT_ON))
  const closing = Math.max(strength, altStrength)
  if (!tipOffset || closing < FREEZE_FROM) tipOffset = live
  const k = smoothstep(FREEZE_FROM, FREEZE_FULL, closing)
  anchor = { x: knuckle.x + lerp(live.x, tipOffset.x, k), y: knuckle.y + lerp(live.y, tipOffset.y, k) }
  handFrame.landmarks = landmarks
  handFrame.anchor = anchor
  handFrame.version++

  // ── Map the active zone (mirrored) onto the screen, then smooth.
  const zx = (1 - anchor.x - ACTIVE_ZONE.x0) / (ACTIVE_ZONE.x1 - ACTIVE_ZONE.x0)
  const zy = (anchor.y - ACTIVE_ZONE.y0) / (ACTIVE_ZONE.y1 - ACTIVE_ZONE.y0)
  const rx = fx.filter(clamp01(zx), timeMs) * window.innerWidth
  const ry = fy.filter(clamp01(zy), timeMs) * window.innerHeight
  pointer.pinch = strength

  if (mode === 'none') {
    mode = 'hover'
    pointer.handLock = true
  }

  // ── Magnet: which control (if any) holds the cursor, and where it is drawn.
  if (mode === 'scene') magnet = null
  else if (mode === 'ui') magnet = uiTarget
  else magnet = findMagnet(rx, ry)

  let target: Point = { x: rx, y: ry }
  if (magnet) {
    const snap = snapPoint(magnet, rx, ry)
    const d = rectDistance(rx, ry, magnet.getBoundingClientRect())
    const pull = SNAP_STRENGTH * (1 - smoothstep(0, SNAP_RELEASE, d))
    target = { x: lerp(rx, snap.x, pull), y: lerp(ry, snap.y, pull) }
  }
  if (mode === 'scene') {
    display = { x: target.x + grabOffset.x, y: target.y + grabOffset.y }
    grabOffset = { x: grabOffset.x * GRAB_OFFSET_DECAY, y: grabOffset.y * GRAB_OFFSET_DECAY }
    easing = false
  } else if (!display) {
    display = target
    easing = false
  } else if (magnet || easing) {
    display = { x: lerp(display.x, target.x, SNAP_EASE), y: lerp(display.y, target.y, SNAP_EASE) }
    easing = Math.hypot(display.x - target.x, display.y - target.y) > 1
  } else {
    display = target
  }

  let overScene: boolean
  if (mode === 'scene') overScene = true
  else if (magnet) overScene = isSceneMagnet(magnet)
  else {
    const under = document.elementFromPoint(rx, ry)
    overScene = !!under && !!sceneEl?.contains(under)
  }
  pointerInput.move(display.x / window.innerWidth, display.y / window.innerHeight, 'hand', overScene)
  if (altEma > 0.75 || !altOrigin) altOrigin = { x: display.x / window.innerWidth, y: display.y / window.innerHeight }
  setHover(mode === 'scene' ? null : magnet)

  // ── Actions.
  if (!pinched) {
    if (ratio >= PINCH_OFF) armed = true // fully open again: the next pinch may act
    if (mode === 'scene') pointerInput.up()
    else if (mode === 'ui') endUiPress()
    mode = 'hover'
  } else if (mode === 'hover' && armed) {
    armed = false
    if (magnet && !isSceneMagnet(magnet)) {
      // Controls respond the moment the pinch lands, not on release: no slipping off.
      mode = 'ui'
      uiTarget = magnet
      magnet.classList.add('hand-press')
      if (isRange(magnet)) updateRange(magnet, rx)
      else magnet.click()
    } else if (overScene) {
      pointer.pressTarget = magnet
      if (pointerInput.down()) {
        mode = 'scene'
        grabOffset = { x: display.x - rx, y: display.y - ry }
      }
    }
  } else if (mode === 'ui' && isRange(uiTarget)) {
    updateRange(uiTarget, rx)
  }

  // ── Secondary tap (thumb to middle finger), only while the main pinch is idle.
  if (!altOn) {
    altCount = altDominant && !pinched && mode === 'hover' ? altCount + 1 : 0
    if (altCount >= CONFIRM_FRAMES) {
      altOn = true
      altCount = 0
      if (altArmed) {
        altArmed = false
        emitGesture({ type: 'alt', x: altOrigin?.x ?? pointer.x, y: altOrigin?.y ?? pointer.y })
      }
    }
  } else if (altEma > ALT_OFF) {
    altOn = false
    altArmed = true
  }

  setHand({
    visible: true,
    pinching: pinched,
    disarmed: !armed && mode === 'hover' && ratio < PINCH_OFF,
    alt: altOn,
  })
}

/** Camera turned off or tracking stopped: drop the hand immediately. */
export function resetHand() {
  if (lostTimer) window.clearTimeout(lostTimer)
  if (mode !== 'none') handLost()
  dropSecond()
}

// ─── Second hand (two-hand gestures) ───────────────────────────────────────

export interface TrackedHand {
  landmarks: Landmark[]
  world: Landmark[] | null
}

const second = {
  ratio: 1,
  pinched: false,
  onCount: 0,
  offCount: 0,
  fx: new OneEuro(0.9, 3.5),
  fy: new OneEuro(0.9, 3.5),
}
let twoStartDist = 0

function anchorOf(lm: Landmark[]): Point {
  return {
    x: lerp((lm[2].x + lm[5].x) / 2, (lm[4].x + lm[8].x) / 2, TIP_WEIGHT),
    y: lerp((lm[2].y + lm[5].y) / 2, (lm[4].y + lm[8].y) / 2, TIP_WEIGHT),
  }
}

function pinchRatio(h: TrackedHand, aspect: number) {
  const raw = measurePinch(h.landmarks, h.world, aspect)
  second.ratio = secondPointer.present ? lerp(second.ratio, raw, PINCH_SMOOTH) : raw
  return second.ratio
}

function dropSecond() {
  endTwoHand()
  secondPointer.present = false
  secondPointer.pinched = false
  secondPointer.pinch = 0
  second.pinched = false
  second.onCount = second.offCount = 0
  second.fx.reset()
  second.fy.reset()
}

function processSecond(h: TrackedHand, timeMs: number, aspect: number) {
  const ratio = pinchRatio(h, aspect)
  if (!secondPointer.present) {
    second.pinched = ratio < PINCH_ON
  } else if (!second.pinched) {
    second.onCount = ratio < PINCH_ON ? second.onCount + 1 : 0
    if (second.onCount >= CONFIRM_FRAMES) {
      second.pinched = true
      second.onCount = 0
    }
  } else {
    second.offCount = ratio > PINCH_OFF ? second.offCount + 1 : 0
    if (second.offCount >= CONFIRM_FRAMES) {
      second.pinched = false
      second.offCount = 0
    }
  }
  const a = anchorOf(h.landmarks)
  const zx = (1 - a.x - ACTIVE_ZONE.x0) / (ACTIVE_ZONE.x1 - ACTIVE_ZONE.x0)
  const zy = (a.y - ACTIVE_ZONE.y0) / (ACTIVE_ZONE.y1 - ACTIVE_ZONE.y0)
  secondPointer.x = second.fx.filter(clamp01(zx), timeMs)
  secondPointer.y = second.fy.filter(clamp01(zy), timeMs)
  secondPointer.pinch = clamp01(1 - (ratio - PINCH_ON) / (PINCH_OPEN - PINCH_ON))
  secondPointer.pinched = second.pinched
  secondPointer.present = true
}

function handDistancePx() {
  return Math.hypot(
    (pointer.x - secondPointer.x) * window.innerWidth,
    (pointer.y - secondPointer.y) * window.innerHeight,
  )
}

function endTwoHand() {
  if (!twoHand.active) return
  twoHand.active = false
  emitGesture({ type: 'pinch2', phase: 'end', scale: handDistancePx() / twoStartDist })
}

/** Both hands pinching (and the first one not pressing a control): a zoom gesture. */
function updateTwoHand() {
  const both = pinched && second.pinched && secondPointer.present && mode !== 'ui' && mode !== 'none'
  if (both && !twoHand.active) {
    twoStartDist = Math.max(40, handDistancePx())
    twoHand.active = true
    emitGesture({ type: 'pinch2', phase: 'start', scale: 1 })
  } else if (both) {
    emitGesture({ type: 'pinch2', phase: 'move', scale: handDistancePx() / twoStartDist })
  } else {
    endTwoHand()
  }
}

let lastPrimary: Point | null = null

/**
 * Entry point for every processed camera frame, with 0, 1 or 2 hands. The primary hand
 * (the one nearest to where the cursor hand was) drives the pointer; a second hand only
 * takes part in two-hand gestures.
 */
export function onHandsFrame(hands: TrackedHand[], timeMs: number, aspect: number) {
  if (!hands.length) {
    processPrimary(null, null, timeMs, aspect)
    if (secondPointer.present) dropSecond()
    return
  }
  let primaryIndex = 0
  if (hands.length > 1) {
    const anchors = hands.map((h) => anchorOf(h.landmarks))
    if (lastPrimary) {
      const d = anchors.map((a) => Math.hypot(a.x - lastPrimary!.x, a.y - lastPrimary!.y))
      primaryIndex = d[0] <= d[1] ? 0 : 1
    } else {
      // First sight of two hands: the one on the right of the screen (mirrored) leads.
      primaryIndex = 1 - anchors[0].x > 1 - anchors[1].x ? 0 : 1
    }
  }
  const primary = hands[primaryIndex]
  lastPrimary = anchorOf(primary.landmarks)
  processPrimary(primary.landmarks, primary.world, timeMs, aspect)

  const other = hands.length > 1 ? hands[1 - primaryIndex] : null
  if (other) processSecond(other, timeMs, aspect)
  else if (secondPointer.present) dropSecond()
  updateTwoHand()
}
