import { useState } from 'react'
import type {
  Building,
  BuildingForm,
  Project,
  RoofType,
  Typology,
} from '../schema/project.ts'
import { MAX_FLOORS } from '../schema/project.ts'
import { plotPolygon, polygonArea } from '../engine/index.ts'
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
    T: 'T-shape',
    H: 'H-shape',
    cross: 'Cross',
    stepped: 'Terraced',
    splitLevel: 'Two heights',
  },
  pro: {
    bar: 'Bar',
    L: 'L',
    U: 'U',
    courtyard: 'Courtyard',
    point: 'Point',
    T: 'T',
    H: 'H',
    cross: 'Cross',
    stepped: 'Stepped',
    splitLevel: 'Split-level',
  },
}

/** Wing meaning per form, in the engine's wingDepths order. */
const WING_LABELS: Record<BuildingForm, string[]> = {
  bar: ['Block depth'],
  point: [],
  L: ['Front wing', 'Left wing'],
  U: ['Back wing', 'Left wing', 'Right wing'],
  courtyard: ['Front wing', 'Left wing', 'Right wing', 'Back wing'],
  T: ['Front bar depth', 'Stem width'],
  H: ['Left wing width', 'Right wing width', 'Crossbar depth'],
  cross: ['Horizontal bar depth', 'Vertical bar width'],
  stepped: ['Step depth per floor'],
  splitLevel: ['Left mass width'],
}

/** Slider range for a form's wing values (stepped steps are small). */
const WING_RANGE: Partial<Record<BuildingForm, [number, number]>> = {
  stepped: [0.5, 10],
}

const ROOF_TYPES: RoofType[] = ['flat', 'gabled', 'hipped', 'monoPitch']

/** "Pitched" is the everyday word for the gabled dual-slope (see schema). */
const ROOF_LABELS: Record<Mode, Record<RoofType, string>> = {
  simple: { flat: 'Flat', gabled: 'Pitched', hipped: 'Hipped', monoPitch: 'One slope' },
  pro: { flat: 'Flat', gabled: 'Gabled', hipped: 'Hipped', monoPitch: 'Mono-pitch' },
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

/**
 * A numeric input that keeps what the user typed while they type it. A
 * parseable value is committed immediately (the store validates and may
 * reject it — the text stays put either way, so a rejected edit is never
 * destructive); blur re-syncs to the committed value.
 */
function NumberInput({
  value,
  min,
  step,
  label,
  onCommit,
}: {
  value: number
  min?: number
  step?: number
  label: string
  onCommit: (value: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      type="number"
      aria-label={label}
      value={draft ?? String(value)}
      min={min}
      step={step}
      onChange={(e) => {
        setDraft(e.target.value)
        const n = e.target.valueAsNumber
        if (Number.isFinite(n)) onCommit(n)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

/** The documented resolution assumption for the current edge count. */
const edgeAssumption = (count: number): string =>
  count === 3
    ? 'Three sides fix the triangle exactly.'
    : count === 4
      ? 'The front and back sides are treated as parallel.'
      : 'Side lengths alone don’t pin down a shape with this many corners, ' +
        'so the corners are placed on one circle to close it. For a real plot, ' +
        'switch to Corner points and enter the survey coordinates — those are ' +
        'used exactly.'

/**
 * Plot editing (FR-2, FR-6, FR-16): per-edge lengths with add/remove, or
 * per-vertex coordinates, plus whole-plot rotation and the live site area.
 * Every change routes store → schema → engine; an impossible shape leaves
 * the last valid plot standing and shows the engine's reason below.
 */
function PlotControls({ project }: { project: Project }) {
  const mode = useSitewiseStore((s) => s.mode)
  const editError = useSitewiseStore((s) => s.editError)
  const setPlotEdge = useSitewiseStore((s) => s.setPlotEdge)
  const addPlotEdge = useSitewiseStore((s) => s.addPlotEdge)
  const removePlotEdge = useSitewiseStore((s) => s.removePlotEdge)
  const setPlotVertex = useSitewiseStore((s) => s.setPlotVertex)
  const addPlotVertex = useSitewiseStore((s) => s.addPlotVertex)
  const removePlotVertex = useSitewiseStore((s) => s.removePlotVertex)
  const setPlotRotation = useSitewiseStore((s) => s.setPlotRotation)
  const convertPlot = useSitewiseStore((s) => s.convertPlot)
  const pro = mode === 'pro'
  const plot = project.plot

  // The stored plot always resolves (invalid edits never commit).
  const area = polygonArea(plotPolygon(plot))
  const count = plot.kind === 'edges' ? plot.edgeLengths.length : plot.vertices.length

  return (
    <section>
      <h2>
        {pro ? 'Plot' : 'Your land'}
        <span className="h2-value">
          {area.toLocaleString(undefined, { maximumFractionDigits: 1 })} m²
        </span>
      </h2>
      <div className="segmented" role="tablist" aria-label="Plot input kind">
        {(['edges', 'vertices'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            className={kind === plot.kind ? 'active' : ''}
            onClick={() => convertPlot(kind)}
          >
            {kind === 'edges' ? 'Side lengths' : 'Corner points'}
          </button>
        ))}
      </div>

      {plot.kind === 'edges' && (
        <div className="num-list">
          {plot.edgeLengths.map((length, i) => (
            <div className="num-row" key={`${count}-${i}`}>
              <span>Side {i + 1}</span>
              <NumberInput
                label={`Side ${i + 1} length`}
                value={length}
                min={0.1}
                step={0.5}
                onCommit={(v) => setPlotEdge(i, v)}
              />
              <button
                type="button"
                className="row-delete"
                aria-label={`Remove side ${i + 1}`}
                disabled={count <= 3}
                onClick={() => removePlotEdge(i)}
              >
                ×
              </button>
            </div>
          ))}
          <button type="button" className="add-row" onClick={addPlotEdge}>
            + Add a side
          </button>
        </div>
      )}

      {plot.kind === 'vertices' && (
        <div className="num-list">
          {plot.vertices.map((v, i) => (
            <div className="num-row" key={`${count}-${i}`}>
              <span>Corner {i + 1}</span>
              <NumberInput
                label={`Corner ${i + 1} X`}
                value={v.x}
                step={0.5}
                onCommit={(x) => setPlotVertex(i, { x })}
              />
              <NumberInput
                label={`Corner ${i + 1} Y`}
                value={v.y}
                step={0.5}
                onCommit={(y) => setPlotVertex(i, { y })}
              />
              <button
                type="button"
                className="row-delete"
                aria-label={`Remove corner ${i + 1}`}
                disabled={count <= 3}
                onClick={() => removePlotVertex(i)}
              >
                ×
              </button>
            </div>
          ))}
          <button type="button" className="add-row" onClick={addPlotVertex}>
            + Add a corner
          </button>
        </div>
      )}

      <SliderField
        label={pro ? 'Plot rotation' : 'Rotate plot'}
        value={plot.rotationDeg}
        min={-180}
        max={180}
        step={1}
        unit="°"
        exact={pro}
        onChange={setPlotRotation}
      />

      <p className="rail-hint">
        {plot.kind === 'vertices'
          ? 'Corner coordinates are used exactly as entered.'
          : edgeAssumption(count)}
      </p>
      {editError !== null && <p className="edit-error">{editError}</p>}
    </section>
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
  const [wingMin, wingMax] = WING_RANGE[building.form] ?? [2, 30]
  const floorHeightAt = (f: number): number =>
    building.floorHeights?.[f] ?? building.floorHeight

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
        <h2>{pro ? 'Roof' : 'Roof shape'}</h2>
        <div className="form-picker">
          {ROOF_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              className={type === building.roof.type ? 'active' : ''}
              onClick={() => patch({ roof: { ...building.roof, type } })}
            >
              {ROOF_LABELS[mode][type]}
            </button>
          ))}
        </div>
        {building.roof.type !== 'flat' && (
          <SliderField
            label={pro ? 'Pitch' : 'Roof slope'}
            value={building.roof.pitchDeg}
            min={5}
            max={60}
            step={1}
            unit="°"
            exact={pro}
            onChange={(pitchDeg) => patch({ roof: { ...building.roof, pitchDeg } })}
          />
        )}
      </section>

      <section>
        <h2>Size</h2>
        <StepperField
          label="Floors"
          value={building.floors}
          min={1}
          max={MAX_FLOORS[building.typology]}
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

      {pro && building.floors > 1 && (
        <section>
          <h2>Per-floor heights</h2>
          <div className="num-list">
            {Array.from({ length: building.floors }, (_, f) => (
              <div className="num-row" key={`${building.floors}-${f}`}>
                <span>{f === 0 ? 'Ground floor' : `Floor ${f + 1}`}</span>
                <NumberInput
                  label={`Height of floor ${f + 1}`}
                  value={floorHeightAt(f)}
                  min={2}
                  step={0.1}
                  onCommit={(v) =>
                    patch({
                      floorHeights: Array.from(
                        { length: building.floors },
                        (_, i) => (i === f ? v : floorHeightAt(i)),
                      ),
                    })
                  }
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2>{pro ? 'Placement' : 'Position'}</h2>
        <SliderField
          label={pro ? 'Rotation' : 'Rotate building'}
          value={building.rotationDeg}
          min={-180}
          max={180}
          step={1}
          unit="°"
          exact={pro}
          onChange={(rotationDeg) => patch({ rotationDeg })}
        />
        {pro && (
          <>
            <SliderField
              label="Offset X"
              value={building.offset.x}
              min={-50}
              max={50}
              step={0.5}
              exact
              onChange={(x) => patch({ offset: { ...building.offset, x } })}
            />
            <SliderField
              label="Offset Y"
              value={building.offset.y}
              min={-50}
              max={50}
              step={0.5}
              exact
              onChange={(y) => patch({ offset: { ...building.offset, y } })}
            />
            <SliderField
              label="Setback from edges"
              value={building.setback}
              min={0}
              max={20}
              step={0.5}
              exact
              onChange={(setback) => patch({ setback })}
            />
          </>
        )}
      </section>

      {pro && wingLabels.length > 0 && (
        <section>
          <h2>Wing depths</h2>
          {wingLabels.map((label, i) => (
            <SliderField
              key={`${building.form}-${label}`}
              label={label}
              value={wings[i]}
              min={wingMin}
              max={wingMax}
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
          <PlotControls project={project} />
          <BuildingControls building={project.building} />
          <SiteBlockControls project={project} />
        </>
      ) : (
        <p className="rail-hint">Pick a template — a building appears instantly, ready to shape.</p>
      )}
    </aside>
  )
}
