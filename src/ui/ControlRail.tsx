import type { Building, BuildingForm, Project, Typology } from '../schema/project.ts'
import { useSitewiseStore, type Mode } from './store.ts'
import { BLOCK_CATALOG, BLOCK_TYPES } from './blockCatalog.ts'
import './ui.css'

/**
 * The fast-door control rail (FR-11, FR-12, FR-21): template gallery,
 * guided controls, and the Simple / Pro toggle. Progressive disclosure
 * only — Pro reveals more controls over the SAME project object.
 */

const TEMPLATES: { typology: Typology; label: string; hint: string }[] = [
  { typology: 'house', label: 'House', hint: '2 floors · 12 × 8 m' },
  { typology: 'school', label: 'School', hint: 'L-shape · 40 × 30 m' },
  { typology: 'shop', label: 'Shop', hint: '1 floor · 15 × 10 m' },
  { typology: 'apartment', label: 'Apartments', hint: '4 floors · 20 × 15 m' },
]

/** Plain language in Simple; architectural vocabulary only in Pro. */
const FORM_LABELS: Record<Mode, Record<BuildingForm, string>> = {
  simple: {
    bar: 'Long block',
    L: 'L-shape',
    U: 'U-shape',
    courtyard: 'Courtyard',
    point: 'Solid block',
  },
  pro: {
    bar: 'Bar',
    L: 'L',
    U: 'U',
    courtyard: 'Courtyard',
    point: 'Point',
  },
}

/** Wing meaning per form, in the engine's wingDepths order. */
const WING_LABELS: Record<BuildingForm, string[]> = {
  bar: ['Block depth'],
  point: [],
  L: ['Front wing', 'Left wing'],
  U: ['Back wing', 'Left wing', 'Right wing'],
  courtyard: ['Front wing', 'Left wing', 'Right wing', 'Back wing'],
}

function ModeToggle() {
  const mode = useSitewiseStore((s) => s.mode)
  const setMode = useSitewiseStore((s) => s.setMode)
  return (
    <div className="segmented" role="tablist" aria-label="Control detail">
      {(['simple', 'pro'] as const).map((m) => (
        <button
          key={m}
          type="button"
          className={m === mode ? 'active' : ''}
          onClick={() => setMode(m)}
        >
          {m === 'simple' ? 'Simple' : 'Pro'}
        </button>
      ))}
    </div>
  )
}

/**
 * Massing / Presentation toggle (FR-23). Presentation is the free Level 2
 * real-time preview — same geometry, appearance only, never an AI call.
 */
function ViewModeToggle() {
  const viewMode = useSitewiseStore((s) => s.viewMode)
  const setViewMode = useSitewiseStore((s) => s.setViewMode)
  return (
    <section>
      <h2>View</h2>
      <div className="segmented" role="tablist" aria-label="View mode">
        {(['massing', 'presentation'] as const).map((v) => (
          <button
            key={v}
            type="button"
            className={v === viewMode ? 'active' : ''}
            onClick={() => setViewMode(v)}
          >
            {v === 'massing' ? 'Massing' : 'Presentation'}
          </button>
        ))}
      </div>
    </section>
  )
}

const formatTimeOfDay = (t: number): string => {
  const h = Math.floor(t)
  const m = Math.round((t - h) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Real-sun controls (FR-25): date + time drive suncalc in the scene. */
function SunControls() {
  const sunDate = useSitewiseStore((s) => s.sunDate)
  const sunTime = useSitewiseStore((s) => s.sunTime)
  const setSunDate = useSitewiseStore((s) => s.setSunDate)
  const setSunTime = useSitewiseStore((s) => s.setSunTime)
  return (
    <section>
      <h2>Sunlight</h2>
      <label className="field">
        <span className="field-head">Date</span>
        <input
          type="date"
          value={sunDate}
          onChange={(e) => {
            if (e.target.value !== '') setSunDate(e.target.value)
          }}
        />
      </label>
      <label className="field">
        <span className="field-head">
          Time of day
          <span className="field-value">{formatTimeOfDay(sunTime)}</span>
        </span>
        <input
          type="range"
          value={sunTime}
          min={0}
          max={24}
          step={0.25}
          aria-label="Time of day"
          onChange={(e) => {
            if (Number.isFinite(e.target.valueAsNumber)) {
              setSunTime(e.target.valueAsNumber)
            }
          }}
        />
      </label>
    </section>
  )
}

function TemplateGallery() {
  const active = useSitewiseStore((s) => s.project?.building.typology)
  const loadTemplate = useSitewiseStore((s) => s.loadTemplate)
  return (
    <section>
      <h2>Start with a template</h2>
      <div className="gallery">
        {TEMPLATES.map(({ typology, label, hint }) => (
          <button
            key={typology}
            type="button"
            className={typology === active ? 'active' : ''}
            onClick={() => loadTemplate(typology)}
          >
            <strong>{label}</strong>
            <span>{hint}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

interface SliderFieldProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit?: string
  /** Show an exact numeric input beside the slider (Pro). */
  exact?: boolean
  onChange: (value: number) => void
}

function SliderField({ label, value, min, max, step, unit = ' m', exact, onChange }: SliderFieldProps) {
  const commit = (raw: number): void => {
    if (Number.isFinite(raw)) onChange(raw)
  }
  return (
    <label className="field">
      <span className="field-head">
        {label}
        {!exact && (
          <span className="field-value">
            {value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            {unit}
          </span>
        )}
        {exact && (
          <input
            type="number"
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={(e) => commit(e.target.valueAsNumber)}
            onBlur={(e) => {
              e.target.value = String(value)
            }}
          />
        )}
      </span>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => commit(e.target.valueAsNumber)}
      />
    </label>
  )
}

function StepperField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}) {
  return (
    <div className="field">
      <span className="field-head">{label}</span>
      <div className="stepper">
        <button type="button" disabled={value <= min} onClick={() => onChange(value - 1)}>
          −
        </button>
        <span>{value}</span>
        <button type="button" disabled={value >= max} onClick={() => onChange(value + 1)}>
          +
        </button>
      </div>
    </div>
  )
}

function BuildingControls({ building }: { building: Building }) {
  const mode = useSitewiseStore((s) => s.mode)
  const updateProject = useSitewiseStore((s) => s.updateProject)
  const pro = mode === 'pro'

  const patch = (changes: Partial<Building>): void =>
    updateProject((p) => ({ ...p, building: { ...p.building, ...changes } }))

  const wingLabels = WING_LABELS[building.form]
  // Materialise the engine's reuse rule (missing entries reuse the last) so
  // editing one wing never silently changes another.
  const wings = wingLabels.map(
    (_, i) => building.wingDepths[Math.min(i, building.wingDepths.length - 1)],
  )

  return (
    <>
      <section>
        <h2>{pro ? 'Form' : 'Shape'}</h2>
        <div className="form-picker">
          {(Object.keys(FORM_LABELS.pro) as BuildingForm[]).map((form) => (
            <button
              key={form}
              type="button"
              className={form === building.form ? 'active' : ''}
              onClick={() => patch({ form })}
            >
              {FORM_LABELS[mode][form]}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>Size</h2>
        <StepperField
          label="Floors"
          value={building.floors}
          min={1}
          max={50}
          onChange={(floors) => patch({ floors })}
        />
        <SliderField
          label={pro ? 'Floor-to-floor height' : 'Floor height'}
          value={building.floorHeight}
          min={2}
          max={6}
          step={0.1}
          exact={pro}
          onChange={(floorHeight) => patch({ floorHeight })}
        />
        <SliderField
          label="Width"
          value={building.footprint.width}
          min={4}
          max={100}
          step={0.5}
          exact={pro}
          onChange={(width) => patch({ footprint: { ...building.footprint, width } })}
        />
        <SliderField
          label="Depth"
          value={building.footprint.depth}
          min={4}
          max={100}
          step={0.5}
          exact={pro}
          onChange={(depth) => patch({ footprint: { ...building.footprint, depth } })}
        />
      </section>

      {pro && wingLabels.length > 0 && (
        <section>
          <h2>Wing depths</h2>
          {wingLabels.map((label, i) => (
            <SliderField
              key={`${building.form}-${label}`}
              label={label}
              value={wings[i]}
              min={2}
              max={30}
              step={0.5}
              exact
              onChange={(v) => {
                const next = [...wings]
                next[i] = v
                patch({ wingDepths: next })
              }}
            />
          ))}
        </section>
      )}
    </>
  )
}

const formatNumber = (v: number): string =>
  v.toLocaleString(undefined, { maximumFractionDigits: 2 })

/** Site-program palette, placed-block list, and resize fields (FR-19/FR-20). */
function SiteBlockControls({ project }: { project: Project }) {
  const mode = useSitewiseStore((s) => s.mode)
  const selected = useSitewiseStore((s) => s.selectedBlock)
  const addBlock = useSitewiseStore((s) => s.addBlock)
  const selectBlock = useSitewiseStore((s) => s.selectBlock)
  const resizeBlock = useSitewiseStore((s) => s.resizeBlock)
  const removeBlock = useSitewiseStore((s) => s.removeBlock)
  const pro = mode === 'pro'
  const blocks = project.siteBlocks
  const current = selected === null ? undefined : blocks[selected]

  return (
    <section>
      <h2>{pro ? 'Site program' : 'Outdoor areas'}</h2>
      <div className="block-palette">
        {BLOCK_TYPES.map((type) => (
          <button key={type} type="button" onClick={() => addBlock(type)}>
            {BLOCK_CATALOG[type].label}
          </button>
        ))}
      </div>
      {blocks.length === 0 && (
        <p className="rail-hint">
          Tap a type to add it, then drag it into place on the plot.
        </p>
      )}
      {blocks.length > 0 && (
        <ul className="block-list">
          {blocks.map((block, i) => (
            <li key={i}>
              <button
                type="button"
                className={i === selected ? 'active' : ''}
                onClick={() => selectBlock(i === selected ? null : i)}
              >
                {block.label}
                <span>
                  {formatNumber(block.width)} × {formatNumber(block.depth)} m
                </span>
              </button>
              <button
                type="button"
                className="block-delete"
                aria-label={`Delete ${block.label}`}
                onClick={() => removeBlock(i)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {current !== undefined && selected !== null && (
        <div className="block-size">
          <h2>{current.label} — size</h2>
          <SliderField
            label="Width"
            value={current.width}
            min={0.5}
            max={50}
            step={0.5}
            exact={pro}
            onChange={(width) => resizeBlock(selected, { width })}
          />
          <SliderField
            label="Depth"
            value={current.depth}
            min={0.5}
            max={50}
            step={0.5}
            exact={pro}
            onChange={(depth) => resizeBlock(selected, { depth })}
          />
        </div>
      )}
    </section>
  )
}

export function ControlRail() {
  const project = useSitewiseStore((s) => s.project)
  const viewMode = useSitewiseStore((s) => s.viewMode)
  return (
    <aside className="rail">
      <header className="rail-header">
        <h1>Sitewise</h1>
        <ModeToggle />
      </header>
      <TemplateGallery />
      {project ? (
        <>
          <ViewModeToggle />
          {viewMode === 'presentation' && <SunControls />}
          <BuildingControls building={project.building} />
          <SiteBlockControls project={project} />
        </>
      ) : (
        <p className="rail-hint">Pick a template — a building appears instantly, ready to shape.</p>
      )}
    </aside>
  )
}
