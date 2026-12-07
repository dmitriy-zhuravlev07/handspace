import { useEffect, useLayoutEffect, useRef } from 'react'
import { onGrab, type GrabEvent, type GrabEventType } from './pointer'

export type GrabHandlers = Partial<Record<GrabEventType, (e: GrabEvent) => void>>

/** Subscribes a scene to grab events. Handlers can change between renders. */
export function useGrab(handlers: GrabHandlers) {
  const ref = useRef(handlers)
  useLayoutEffect(() => {
    ref.current = handlers
  })
  useEffect(() => onGrab((e) => ref.current[e.type]?.(e)), [])
}
