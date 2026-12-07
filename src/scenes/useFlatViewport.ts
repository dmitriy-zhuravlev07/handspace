import { useThree } from '@react-three/fiber'
import { useMemo } from 'react'

/** Size of the z = 0 plane visible to the current camera, in world units. */
export function useFlatViewport() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const getCurrentViewport = useThree((s) => s.viewport.getCurrentViewport)
  return useMemo(() => {
    const vp = getCurrentViewport(camera, [0, 0, 0], size)
    return { width: vp.width, height: vp.height }
  }, [camera, size, getCurrentViewport])
}

/** Screen position (0..1, origin top-left) → point on the z = 0 plane. */
export function screenToPlane(
  x: number,
  y: number,
  vp: { width: number; height: number },
): [number, number] {
  return [(x - 0.5) * vp.width, (0.5 - y) * vp.height]
}
