import { memo, useEffect, useState, type CSSProperties } from 'react'
import { useT } from '../i18n'
import { Segmented, Slider } from '../ui/controls'
import { useGraph } from './graphStore'
import { CheckIcon, NODE_ICONS, TrashIcon } from './icons'
import { NODE_TYPES, NODE_W, PORT_Y } from './nodeTypes'

/** DOM handles the frame loop writes into (scope, value, active state), keyed by node id. */
export interface CardRefs {
  el: HTMLDivElement
  scope: SVGPolylineElement
  value: HTMLSpanElement
}
export const cardRefs = new Map<string, CardRefs>()

const SCOPE_W = 176
const SCOPE_H = 30

export const NodeCard = memo(function NodeCard({ id }: { id: string }) {
  const t = useT()
  const node = useGraph((s) => s.nodes.find((n) => n.id === id))
  const wiredIn = useGraph((s) => s.links.some((l) => l.to === id))
  const wiredOut = useGraph((s) => s.links.some((l) => l.from === id))
  if (!node) return null
  const def = NODE_TYPES[node.type]
  const names = t.nodes.types[node.type]

  const register = (key: keyof CardRefs) => (el: Element | null) => {
    const cur = cardRefs.get(id) ?? ({} as CardRefs)
    if (el) {
      ;(cur as unknown as Record<string, Element>)[key] = el
      cardRefs.set(id, cur)
    } else if (key === 'el') {
      cardRefs.delete(id)
    }
  }

  return (
    <div
      ref={register('el')}
      className="gnode"
      data-node={id}
      data-group={def.group}
      data-open={node.open}
      style={{ transform: `translate(${node.x}px, ${node.y}px)`, width: NODE_W, '--port-y': `${PORT_Y}px` } as CSSProperties}
    >
      {def.input && <span className="gport gport-in" data-port-in={id} data-magnet="" data-wired={wiredIn} />}
      {def.output && <span className="gport gport-out" data-port-out={id} data-magnet="" data-wired={wiredOut} />}

      <div className="gnode-head">
        <span className="gnode-icon" aria-hidden="true">
          <svg viewBox="0 0 20 20" fill="none">
            {NODE_ICONS[node.type]}
          </svg>
        </span>
        <span className="gnode-titles">
          <span className="gnode-title">{names.name}</span>
          <span className="gnode-kind">
            {t.nodes.groups[def.group]} · {names.kind}
          </span>
        </span>
        <span className="gnode-check" aria-hidden="true">
          <CheckIcon />
        </span>
      </div>

      <div className="gnode-scope">
        <svg viewBox={`0 0 ${SCOPE_W} ${SCOPE_H}`} preserveAspectRatio="none" aria-hidden="true">
          <line x1="0" y1={SCOPE_H - 1} x2={SCOPE_W} y2={SCOPE_H - 1} className="gnode-scope-base" />
          <polyline ref={register('scope')} points="" />
        </svg>
        <span ref={register('value')} className="gnode-value">
          0.00
        </span>
      </div>

      {node.open && (
        <div className="gnode-params">
          {def.params.map((p) =>
            p.kind === 'range' ? (
              <Slider
                key={p.key}
                label={t.nodes.params[p.key as keyof typeof t.nodes.params]}
                value={node.params[p.key]}
                min={p.min}
                max={p.max}
                step={p.step}
                format={(v) => `${p.step < 1 ? v.toFixed(2) : Math.round(v)}${t.nodes.paramUnits[p.key] ?? ''}`}
                onChange={(v) => useGraph.getState().setParam(id, p.key, v)}
              />
            ) : (
              <Segmented
                key={p.key}
                label={t.nodes.params[p.key as keyof typeof t.nodes.params]}
                value={String(node.params[p.key])}
                options={(p.key === 'mode' ? t.nodes.modes : t.nodes.palettes).map((label, i) => ({
                  value: String(i),
                  label,
                }))}
                onChange={(v) => useGraph.getState().setParam(id, p.key, Number(v))}
              />
            ),
          )}
          <RemoveButton id={id} />
        </div>
      )}

      {/* A real button: a hand pinch on it clicks at once, like any other control. */}
      <button
        type="button"
        className="gnode-toggle"
        aria-expanded={node.open}
        aria-label={t.nodes.settings}
        onClick={() => useGraph.getState().toggleOpen(id)}
      >
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M4.5 6.5 8 10l3.5-3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  )
})

/**
 * Two-step delete: the first press arms it ("Confirm"), a second press within a few
 * seconds removes the node. A stray pinch can never delete anything on its own.
 */
function RemoveButton({ id }: { id: string }) {
  const t = useT()
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = window.setTimeout(() => setArmed(false), 3000)
    return () => window.clearTimeout(timer)
  }, [armed])
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm gnode-remove"
      data-armed={armed}
      onClick={() => (armed ? useGraph.getState().removeNode(id) : setArmed(true))}
    >
      <TrashIcon />
      {armed ? t.nodes.confirmRemove : t.nodes.remove}
    </button>
  )
}

/** Writes the live value, oscilloscope and active flag for every card (called per frame). */
export function paintCards(signals: Map<string, number>, history: Map<string, number[]>, active: Set<string>) {
  for (const [id, refs] of cardRefs) {
    const v = signals.get(id) ?? 0
    if (refs.value) refs.value.textContent = v.toFixed(2)
    if (refs.el) refs.el.dataset.active = String(active.has(id))
    const h = history.get(id)
    if (refs.scope && h && h.length > 1) {
      const step = SCOPE_W / (h.length - 1)
      let pts = ''
      for (let i = 0; i < h.length; i++) pts += `${(i * step).toFixed(1)},${(SCOPE_H - 2 - h[i] * (SCOPE_H - 5)).toFixed(1)} `
      refs.scope.setAttribute('points', pts)
    }
  }
}
