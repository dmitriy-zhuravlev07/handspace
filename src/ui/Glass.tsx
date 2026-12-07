import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type HTMLAttributes,
  type ReactNode,
} from 'react'
import { QUALITY, useQuality } from '../state/quality'

/**
 * Liquid glass: a backdrop-filter built from an SVG filter whose displacement map
 * is generated for the element's exact size and corner radius. The flat centre is
 * left untouched; inside a rim ("bezel") the backdrop is pulled inward like the edge
 * of a lens, with a slight per-channel split for chromatic aberration.
 *
 * Only Chromium renders url() filters on the backdrop. Other browsers keep the
 * plain frosted blur from the `.glass` class.
 */

function detectSupport(): boolean {
  if (typeof navigator === 'undefined') return false
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } })
    .userAgentData?.brands
  if (brands) return brands.some((b) => b.brand === 'Chromium')
  return /Chrome\//.test(navigator.userAgent) && !/Firefox\//.test(navigator.userAgent)
}

const SUPPORTED = detectSupport()

/** Encodes, per pixel, which way to sample the backdrop: R = x, G = y, 128 = no shift. */
function displacementMap(w: number, h: number, radius: number, bezel: number): string {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(w, h)
  const data = img.data
  const hw = w / 2
  const hh = h / 2
  const r = Math.min(radius, hw, hh)
  const b = Math.min(bezel, hw, hh)

  for (let y = 0; y < h; y++) {
    const py = y + 0.5 - hh
    const qy = Math.abs(py) - (hh - r)
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - hw
      const qx = Math.abs(px) - (hw - r)
      const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0))
      const inside = Math.min(Math.max(qx, qy), 0)
      const depth = -(outside + inside - r) // 0 at the edge, grows inward

      const i = (y * w + x) * 4
      data[i + 2] = 128
      data[i + 3] = 255
      if (depth < 0 || depth >= b) {
        data[i] = 128
        data[i + 1] = 128
        continue
      }

      // Outward normal of the rounded rectangle.
      let nx: number
      let ny: number
      if (qx > 0 && qy > 0) {
        const l = Math.hypot(qx, qy) || 1
        nx = qx / l
        ny = qy / l
      } else if (qx > qy) {
        nx = 1
        ny = 0
      } else {
        nx = 0
        ny = 1
      }
      nx *= Math.sign(px) || 1
      ny *= Math.sign(py) || 1

      const t = 1 - depth / b // 1 at the edge → 0 at the inner end of the rim
      const mag = t * t * (1.6 - 0.6 * t)
      // Sample inward (−normal): never reads outside the element's backdrop.
      data[i] = 128 - nx * mag * 127
      data[i + 1] = 128 - ny * mag * 127
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL()
}

const CHANNELS = [
  { scale: 1, matrix: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0' },
  { scale: 0.93, matrix: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0' },
  { scale: 0.86, matrix: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' },
]

type GlassProps = HTMLAttributes<HTMLElement> & {
  as?: ElementType
  radius: number
  /** Width of the refracting rim, px. */
  bezel?: number
  /** Maximum backdrop shift at the very edge, px. */
  refraction?: number
  /** Frost blur of the backdrop, px. */
  frost?: number
  children?: ReactNode
}

export function Glass({
  as: Tag = 'div',
  radius,
  bezel = 22,
  refraction = 46,
  frost = 7,
  className,
  style,
  children,
  ...rest
}: GlassProps) {
  const ref = useRef<HTMLElement>(null)
  const id = `lg-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const [map, setMap] = useState<{ url: string; w: number; h: number } | null>(null)
  // Refraction is the most expensive effect on the page: the low quality tier drops it.
  const quality = useQuality((s) => s.quality)
  const refract = refraction > 0 && SUPPORTED && QUALITY[quality].refraction

  useLayoutEffect(() => {
    const el = ref.current
    if (!refract || !el) {
      setMap(null)
      return
    }
    let raf = 0
    let timer = 0
    let url = ''
    let drawn = ''
    const measure = () => [Math.round(el.offsetWidth), Math.round(el.offsetHeight)] as const
    const regenerate = () => {
      const [w, h] = measure()
      if (!w || !h) return
      drawn = `${w}x${h}`
      url = displacementMap(w, h, radius, bezel)
      setMap({ url, w, h })
    }
    // While the element is resizing (e.g. a panel expanding), the filter region follows
    // every frame and the existing map is stretched to fit; the map itself is redrawn
    // once the size settles, so animations don't re-encode an image per frame.
    const follow = () => {
      const [w, h] = measure()
      if (!w || !h || `${w}x${h}` === drawn) return
      setMap((prev) => (prev && prev.w === w && prev.h === h ? prev : { url: prev?.url ?? url, w, h }))
      window.clearTimeout(timer)
      timer = window.setTimeout(regenerate, 140)
    }
    regenerate()
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(follow)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
    }
  }, [radius, bezel, refract])

  const filter = map?.url ? `url(#${id}) saturate(1.55) brightness(1.06)` : undefined
  const merged: CSSProperties = {
    ...style,
    borderRadius: radius,
    ...(filter ? { backdropFilter: filter, WebkitBackdropFilter: filter } : null),
  }

  return (
    <Tag ref={ref} className={`glass ${className ?? ''}`} style={merged} {...rest}>
      {map?.url && (
        <svg className="glass-defs" width="0" height="0" aria-hidden="true" focusable="false">
          <filter
            id={id}
            filterUnits="userSpaceOnUse"
            x="0"
            y="0"
            width={map.w}
            height={map.h}
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur in="SourceGraphic" stdDeviation={frost} result="frost" />
            <feImage
              href={map.url}
              x="0"
              y="0"
              width={map.w}
              height={map.h}
              preserveAspectRatio="none"
              result="map"
            />
            {CHANNELS.map((c, i) => (
              <feDisplacementMap
                key={`d${i}`}
                in="frost"
                in2="map"
                scale={refraction * c.scale}
                xChannelSelector="R"
                yChannelSelector="G"
                result={`d${i}`}
              />
            ))}
            {CHANNELS.map((c, i) => (
              <feColorMatrix key={`c${i}`} in={`d${i}`} type="matrix" values={c.matrix} result={`c${i}`} />
            ))}
            <feBlend in="c0" in2="c1" mode="screen" result="c01" />
            <feBlend in="c01" in2="c2" mode="screen" />
          </filter>
        </svg>
      )}
      {children}
    </Tag>
  )
}
