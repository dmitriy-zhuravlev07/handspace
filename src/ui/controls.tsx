import type { CSSProperties, ReactNode } from 'react'

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  format: (v: number) => string
  onChange: (v: number) => void
}

/** Native range input for accessibility, drawn as a hairline track with a glowing bead. */
export function Slider({ label, value, min, max, step, format, onChange }: SliderProps) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <label style={{ display: 'block' }}>
      <div className="field-label">
        <span>{label}</span>
        <output>{format(value)}</output>
      </div>
      <div className="slider" style={{ '--pct': `${pct}%` } as CSSProperties}>
        <div className="slider-track" />
        <div className="slider-ticks" />
        <div className="slider-fill" />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <div className="slider-thumb" />
      </div>
    </label>
  )
}

interface SegmentedOption<T extends string> {
  value: T
  label: string
  icon?: ReactNode
  /** RGB triplet for the indicator tint, e.g. "255, 191, 110". */
  tone?: string
}

interface SegmentedProps<T extends string> {
  label: string
  value: T
  options: SegmentedOption<T>[]
  onChange: (v: T) => void
}

export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )
  const tone = options[index]?.tone ?? '125, 249, 255'
  return (
    <div>
      <div className="field-label">
        <span>{label}</span>
      </div>
      <div
        className="seg"
        role="group"
        aria-label={label}
        style={{ '--n': options.length, '--i': index, '--tone': tone } as CSSProperties}
      >
        <span className="seg-indicator" aria-hidden="true" />
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
          >
            {o.icon}
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Stat({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) {
  return (
    <div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
    </div>
  )
}

export function Readout({
  cells,
  compact,
}: {
  cells: { label: string; value: ReactNode; unit?: string }[]
  compact?: boolean
}) {
  return (
    <div className={compact ? 'readout readout-compact' : 'readout'}>
      {cells.map((c) => (
        <div key={c.label} className="readout-cell">
          <Stat label={c.label} value={c.value} unit={c.unit} />
        </div>
      ))}
    </div>
  )
}

interface ToggleItem {
  id: string
  label: string
  icon?: ReactNode
  on: boolean
  onToggle: () => void
}

/** A row of independent on/off chips, sized like the segmented control. */
export function ToggleChips({ label, items }: { label: string; items: ToggleItem[] }) {
  return (
    <div>
      <div className="field-label">
        <span>{label}</span>
      </div>
      <div className="chips" role="group" aria-label={label}>
        {items.map((it) => (
          <button key={it.id} type="button" className="chip" aria-pressed={it.on} onClick={it.onToggle}>
            <span className="chip-led" aria-hidden="true" />
            {it.icon}
            {it.label}
          </button>
        ))}
      </div>
    </div>
  )
}
