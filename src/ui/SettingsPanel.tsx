import { useEffect, useId, type CSSProperties, type ReactNode } from 'react'
import { useT } from '../i18n'
import { usePointerUi } from '../input/pointer'
import {
  FIELD_MAX_NODES,
  LIGHT_COLORS,
  LIGHT_DEFAULT,
  TABS,
  TRACE_COLORS,
  TRACE_EFFECTS,
  useApp,
  type FieldMode,
  type TraceEffect,
} from '../state/appStore'
import { Readout, Segmented, Slider, Stat, ToggleChips } from './controls'
import { MAX_NODES, TEMPLATES, useGraph } from '../graph/graphStore'
import { NODE_ICONS } from '../graph/icons'
import { NODE_ORDER, NODE_TYPES } from '../graph/nodeTypes'
import { focusBody } from '../scenes/orbit/OrbitScene'
import { BODIES as SOLAR, bodyById, zoomToDistance } from '../scenes/orbit/planets'
import { useQualitySettings } from '../state/quality'
import { GfxSwitch } from './GfxSwitch'
import { Glass } from './Glass'
import { LanguageSwitch } from './LanguageSwitch'
import { OrbitDial } from './OrbitDial'
import { SettingsSheetHandle } from './SettingsSheetHandle'

function LightPanel() {
  const t = useT()
  const intensity = useApp((s) => s.lightIntensity)
  const color = useApp((s) => s.lightColor)
  const az = useApp((s) => s.lightAzimuth)
  const el = useApp((s) => s.lightElevation)
  const colorId = LIGHT_COLORS.find((c) => c.value === color)?.id

  return (
    <>
      <p className="panel-desc">{t.light.desc}</p>
      <div className="instrument">
        <OrbitDial azimuth={az} elevation={el} label={t.light.dialAria(Math.round(az), Math.round(el))} />
        <div className="instrument-values">
          <Stat label={t.light.azimuth} value={String(Math.round(az)).padStart(3, '0')} unit="°" />
          <Stat label={t.light.elevation} value={String(Math.round(el)).padStart(2, '0')} unit="°" />
        </div>
      </div>
      <Slider
        label={t.light.intensity}
        value={intensity}
        min={0.2}
        max={2}
        step={0.01}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(v) => useApp.setState({ lightIntensity: v })}
      />
      <div>
        <div className="field-label">
          <span>{t.light.color}</span>
          <output>{colorId && t.light.colors[colorId]}</output>
        </div>
        <div className="swatches">
          {LIGHT_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              className="swatch"
              aria-label={t.light.colors[c.id]}
              aria-pressed={c.value === color}
              style={{ '--c': c.value } as CSSProperties}
              onClick={() => useApp.setState({ lightColor: c.value })}
            />
          ))}
        </div>
      </div>
      <button
        type="button"
        className="btn btn-ghost btn-wide"
        onClick={() =>
          useApp.setState((s) => ({
            lightResetToken: s.lightResetToken + 1,
            lightAzimuth: LIGHT_DEFAULT.azimuth,
            lightElevation: LIGHT_DEFAULT.elevation,
          }))
        }
      >
        {t.light.reset}
      </button>
    </>
  )
}

const AttractIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="1.8" fill="currentColor" />
    <path d="M1.5 8h3M14.5 8h-3M8 1.5v3M8 14.5v-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M3.2 6.6 4.6 8 3.2 9.4M12.8 6.6 11.4 8l1.4 1.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const RepelIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="1.8" fill="currentColor" />
    <path d="M4.5 8h-3M11.5 8h3M8 4.5v-3M8 11.5v3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M2.8 6.6 1.4 8l1.4 1.4M13.2 6.6 14.6 8l-1.4 1.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const SwirlIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="1.6" fill="currentColor" />
    <path d="M8 2.2a5.8 5.8 0 0 1 5.8 5.8M13.8 8A5.8 5.8 0 0 1 8 13.8M8 13.8A5.8 5.8 0 0 1 2.2 8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M2.2 8 1 5.6M2.2 8l2.5-.9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
)

const WakeIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M2 5.5h7M1 8h10M2 10.5h7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
    <circle cx="13" cy="8" r="2" fill="currentColor" />
  </svg>
)

const ShockIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="1.6" fill="currentColor" />
    <circle cx="8" cy="8" r="4" stroke="currentColor" strokeWidth="1.2" opacity="0.8" />
    <circle cx="8" cy="8" r="6.6" stroke="currentColor" strokeWidth="1.1" opacity="0.4" />
  </svg>
)

const NodeIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="2.2" fill="currentColor" />
    <path d="M8 2.4a5.6 5.6 0 1 1-5.4 4.1" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
)

const FORMULA: Record<FieldMode, string> = { attract: '−k', repel: '+k', swirl: 'k⊥' }

function FieldPanel() {
  const t = useT()
  const mode = useApp((s) => s.fieldMode)
  const radius = useApp((s) => s.fieldRadius)
  const nodes = useApp((s) => s.fieldNodes.length)
  const wake = useApp((s) => s.fieldWake)
  const shock = useApp((s) => s.fieldShock)
  const nodesOn = useApp((s) => s.fieldNodesOn)
  const { particles } = useQualitySettings()
  return (
    <>
      <p className="panel-desc">{t.field.desc}</p>
      <Segmented
        label={t.field.force}
        value={mode}
        options={[
          { value: 'attract', label: t.field.attract, icon: <AttractIcon /> },
          { value: 'repel', label: t.field.repel, icon: <RepelIcon />, tone: '255, 191, 110' },
          { value: 'swirl', label: t.field.swirl, icon: <SwirlIcon />, tone: '181, 146, 255' },
        ]}
        onChange={(v) => useApp.setState({ fieldMode: v })}
      />
      <Slider
        label={t.field.radius}
        value={radius}
        min={0.08}
        max={0.45}
        step={0.005}
        format={(v) => `${Math.round(v * 100)}`}
        onChange={(v) => useApp.setState({ fieldRadius: v })}
      />
      <ToggleChips
        label={t.field.effects}
        items={[
          { id: 'wake', label: t.field.wake, icon: <WakeIcon />, on: wake, onToggle: () => useApp.setState({ fieldWake: !wake }) },
          { id: 'shock', label: t.field.shock, icon: <ShockIcon />, on: shock, onToggle: () => useApp.setState({ fieldShock: !shock }) },
          { id: 'nodes', label: t.field.nodesToggle, icon: <NodeIcon />, on: nodesOn, onToggle: () => useApp.setState({ fieldNodesOn: !nodesOn }) },
        ]}
      />
      <button
        type="button"
        className="btn btn-ghost btn-wide"
        disabled={nodes === 0 || !nodesOn}
        onClick={() => useApp.setState({ fieldNodes: [] })}
      >
        {t.field.clearNodes}
        <span className="btn-count">
          {nodes}/{FIELD_MAX_NODES}
        </span>
      </button>
      <div className="formula">
        {particles / 1000}K · a = <b>{FORMULA[mode]}</b> · (1 − d / R)²
      </div>
    </>
  )
}

const iconStroke = { stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' as const }

const EFFECT_ICONS: Record<TraceEffect, ReactNode> = {
  glow: (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 11c3-6 6 2 12-6" {...iconStroke} />
    </svg>
  ),
  flow: (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 11c3-6 6 2 12-6" {...iconStroke} strokeDasharray="2.5 2.5" />
    </svg>
  ),
  fade: (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 11c3-6 6 2 12-6" {...iconStroke} opacity="0.35" />
      <path d="M8.5 8.3c2-.6 3.5-2 5.5-3.3" {...iconStroke} />
    </svg>
  ),
}

function TracePanel() {
  const t = useT()
  const strokes = useApp((s) => s.traceStrokes)
  const colorId = useApp((s) => s.traceColor)
  const effect = useApp((s) => s.traceEffect)
  const hex = TRACE_COLORS.find((c) => c.id === colorId)?.value

  return (
    <>
      <p className="panel-desc">{t.trace.desc}</p>
      <div>
        <div className="field-label">
          <span>{t.trace.color}</span>
          <output>{t.trace.colors[colorId]}</output>
        </div>
        <div className="swatches swatches-sm">
          {TRACE_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              className="swatch"
              aria-label={t.trace.colors[c.id]}
              aria-pressed={c.id === colorId}
              style={{ '--c': c.value } as CSSProperties}
              onClick={() => useApp.setState({ traceColor: c.id })}
            />
          ))}
        </div>
      </div>
      <div>
        <Segmented
          label={t.trace.effect}
          value={effect}
          options={TRACE_EFFECTS.map((e) => ({ value: e, label: t.trace.effects[e], icon: EFFECT_ICONS[e] }))}
          onChange={(v) => useApp.setState({ traceEffect: v })}
        />
        <p key={effect} className="effect-desc">
          {t.trace.effectDesc[effect]}
        </p>
      </div>
      <div className="big-count" style={{ '--stroke': hex } as CSSProperties}>
        <div className="big-count-value">{String(strokes).padStart(2, '0')}</div>
        <div style={{ textAlign: 'right' }}>
          <div className="stat-label">{t.trace.strokes}</div>
          <div className="stat-label" style={{ marginTop: 6, color: 'var(--ink-2)' }}>
            {t.trace.effects[effect].toUpperCase()}
          </div>
        </div>
      </div>
      <button
        type="button"
        className="btn btn-accent btn-wide"
        disabled={strokes === 0}
        onClick={() => useApp.setState((s) => ({ traceClearToken: s.traceClearToken + 1 }))}
      >
        {t.trace.clear}
      </button>
    </>
  )
}

function formatDay(hours: number, t: ReturnType<typeof useT>) {
  return hours < 72 ? { value: hours.toFixed(1), unit: t.orbit.hours } : { value: Math.round(hours / 24), unit: t.orbit.days }
}

function formatYear(days: number, t: ReturnType<typeof useT>) {
  return days < 1000 ? { value: Math.round(days), unit: t.orbit.days } : { value: (days / 365.25).toFixed(1), unit: t.orbit.years }
}

function OrbitPanel() {
  const t = useT()
  const focusId = useApp((s) => s.orbitFocus)
  const zoom = useApp((s) => s.orbitZoom)
  const speed = useApp((s) => s.orbitSpeed)
  const focus = focusId ? bodyById(focusId) : null
  const dist = zoomToDistance(zoom, focus)
  // Scene units → a readable figure: altitude in km near a body, AU-ish for the system.
  const distLabel = focus
    ? `${(Math.round(((dist / focus.radius - 1) * focus.radiusKm) / 1000) * 1000).toLocaleString('en-US')} ${t.orbit.km}`
    : `${(dist / 12).toFixed(1)} ${t.orbit.auUnit}`

  return (
    <>
      {!focus && <p className="panel-desc">{t.orbit.desc}</p>}
      <div>
        <div className="field-label">
          <span>{t.orbit.bodiesLabel}</span>
          <output>{focus ? t.orbit.bodies[focus.id].kind : t.orbit.system}</output>
        </div>
        <div className="body-grid" role="group" aria-label={t.orbit.bodiesLabel}>
          {SOLAR.map((b) => (
            <button
              key={b.id}
              type="button"
              className="body-chip"
              aria-pressed={b.id === focusId}
              style={{ '--a': b.swatch[0], '--b': b.swatch[1], '--glow': b.atmosphere ?? b.swatch[0] } as CSSProperties}
              onClick={() => focusBody(b.id)}
            >
              <span className="planet-orb" aria-hidden="true" />
              <span className="body-name">{t.orbit.bodies[b.id].name}</span>
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="btn btn-ghost btn-wide" disabled={!focus} onClick={() => focusBody(null)}>
        {t.orbit.systemView}
      </button>
      <Slider
        label={t.orbit.distance}
        value={zoom}
        min={0}
        max={1}
        step={0.005}
        format={() => distLabel}
        onChange={(v) => useApp.setState({ orbitZoom: v })}
      />
      <Slider
        label={t.orbit.time}
        value={speed}
        min={0}
        max={4}
        step={0.05}
        format={(v) => (v < 0.05 ? t.orbit.paused : `×${v.toFixed(1)}`)}
        onChange={(v) => useApp.setState({ orbitSpeed: v < 0.05 ? 0 : v })}
      />
      {focus && !focus.star && (
        <Readout
          compact
          cells={[
            { label: t.orbit.radius, value: focus.radiusKm.toLocaleString('en-US'), unit: t.orbit.km },
            { label: t.orbit.day, ...formatDay(focus.dayHours, t) },
            { label: t.orbit.year, ...formatYear(focus.yearDays, t) },
            { label: t.orbit.au, value: focus.au, unit: t.orbit.auUnit },
          ]}
        />
      )}
      {focus?.star && (
        <Readout
          compact
          cells={[
            { label: t.orbit.radius, value: focus.radiusKm.toLocaleString('en-US'), unit: t.orbit.km },
            { label: t.orbit.day, ...formatDay(focus.dayHours, t) },
          ]}
        />
      )}
    </>
  )
}

function NodesPanel() {
  const t = useT()
  const template = useGraph((s) => s.template)
  const count = useGraph((s) => s.nodes.length)
  const links = useGraph((s) => s.links.length)
  const full = count >= MAX_NODES

  return (
    <>
      <p className="panel-desc">{t.nodes.desc}</p>
      <Segmented
        label={t.nodes.templates}
        value={template}
        options={TEMPLATES.map((id) => ({ value: id, label: t.nodes.templateNames[id] }))}
        onChange={(v) => useGraph.getState().loadTemplate(v)}
      />
      <div>
        <div className="field-label">
          <span>{t.nodes.add}</span>
          <output>
            {count}/{MAX_NODES}
          </output>
        </div>
        <div className="node-palette" role="group" aria-label={t.nodes.add}>
          {NODE_ORDER.map((type) => (
            <button
              key={type}
              type="button"
              className="node-chip"
              data-group={NODE_TYPES[type].group}
              disabled={full}
              onClick={() => useGraph.getState().addNode(type)}
            >
              <span className="node-chip-icon" aria-hidden="true">
                <svg viewBox="0 0 20 20" fill="none">
                  {NODE_ICONS[type]}
                </svg>
              </span>
              {t.nodes.types[type].name}
            </button>
          ))}
        </div>
      </div>
      <Readout
        compact
        cells={[
          { label: t.nodes.nodes, value: count },
          { label: t.nodes.links, value: links },
        ]}
      />
      <button type="button" className="btn btn-ghost btn-wide" onClick={() => useGraph.getState().loadTemplate(template)}>
        {t.nodes.reset}
      </button>
    </>
  )
}

const BODIES = { light: LightPanel, field: FieldPanel, trace: TracePanel, orbit: OrbitPanel, nodes: NodesPanel } as const

interface SettingsPanelProps {
  mobile: boolean
  sheetOpen: boolean
  toggleSheet: () => void
}

export function SettingsPanel({ mobile, sheetOpen, toggleSheet }: SettingsPanelProps) {
  const t = useT()
  const tab = useApp((s) => s.tab)
  const phase = usePointerUi((s) => s.phase)
  const title = t.tabs[tab]
  const Body = BODIES[tab]
  const index = TABS.findIndex((x) => x.id === tab) + 1
  // On phones the panel is a bottom sheet that opens from its header.
  const open = !mobile || sheetOpen
  const controlsId = useId()

  useEffect(() => {
    if (!open || tab !== 'trace') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'c' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        useApp.setState((s) => ({ traceClearToken: s.traceClearToken + 1 }))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, tab])

  const heading = (
    <header className="panel-head">
      <div className="kicker">
        <span>{t.panel.exp(index)}</span>
        <span className="kicker-line" />
        <span className="kicker-live">
          <span className="dot" data-tone={phase === 'grab' ? 'accent' : undefined} />
          {phase === 'grab' ? t.panel.active : t.panel.ready}
        </span>
      </div>
      <h2 className="panel-title">{title}</h2>
    </header>
  )

  return (
    <Glass
      as="aside"
      className="panel rise"
      data-open={open}
      radius={30}
      bezel={26}
      refraction={mobile ? 0 : 52}
      frost={9}
      style={{ '--d': '0.12s' } as CSSProperties}
      aria-label={t.panel.settings(title)}
    >
      {mobile ? (
        <SettingsSheetHandle
          open={open}
          label={open ? t.panel.collapse : t.panel.expand}
          controlsId={controlsId}
          onToggle={toggleSheet}
        >
          {heading}
        </SettingsSheetHandle>
      ) : heading}
      <div id={controlsId} className="sheet-body" inert={!open}>
        <div key={tab} className="sheet-body-clip">
          <div className="panel-body">
            <Body />
            {mobile && (
              <div className="sheet-prefs">
                <GfxSwitch />
                <LanguageSwitch />
              </div>
            )}
          </div>
        </div>
      </div>
    </Glass>
  )
}
