import { z } from 'zod'

/**
 * The single typed source of truth for every Sitewise project (FR-1):
 * Plot, Building, and SiteBlock[]. Everything downstream — engine, scene,
 * brief, render — reads only this.
 *
 * All objects are strict: unknown keys are REJECTED, never stripped, so
 * out-of-schema input (e.g. from the prompt layer) fails validation instead
 * of being silently coerced (FR-4).
 */

/** A positive, finite length in metres. */
const length = z.number().finite().positive()

/** A 2D point in metres, plot-local coordinates. */
const point2 = z.strictObject({
  x: z.number().finite(),
  y: z.number().finite(),
})

// ------------------------------------------------------------- Plot (FR-2)

/**
 * Whole-plot rotation in degrees, counterclockwise in plan, applied by the
 * engine about the resolved polygon's centroid. Presentation of the SAME
 * exact polygon at a different bearing — lengths and area are unchanged.
 */
const plotRotation = z.number().finite().min(-360).max(360).default(0)

/**
 * A plot is entered either as ordered edge lengths (rectangular or N-sided;
 * see src/engine/plot.ts for the documented per-edge-count assumptions) or
 * as explicit vertices for arbitrary polygons. The engine resolves both to
 * an exact polygon — never an approximation (FR-6).
 */
export const plotSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('edges'),
    name: z.string().min(1),
    /** Edge lengths in metres, in order around the boundary. */
    edgeLengths: z.array(length).min(3),
    rotationDeg: plotRotation,
  }),
  z.strictObject({
    kind: z.literal('vertices'),
    name: z.string().min(1),
    /** Vertices in order around the boundary, without a closing repeat. */
    vertices: z.array(point2).min(3),
    rotationDeg: plotRotation,
  }),
])

// --------------------------------------------------------- Building (FR-3)

export const typologySchema = z.enum(['house', 'school', 'shop', 'apartment'])

/**
 * Building form. Every form is a set of axis-aligned rectangular wings
 * inside the footprint envelope; wingDepths gives one metre value per wing,
 * IN THIS ORDER (missing entries reuse the last — see src/engine/building.ts
 * for the exact wing rectangles):
 *
 *   bar         [depth]                     one front strip
 *   point       (unused)                    the solid envelope
 *   L           [front, left]
 *   U           [back, left, right]         opens to the front
 *   courtyard   [front, left, right, back]  closed ring, inner void
 *   T           [front, stem]               front bar + centred stem to the back
 *   H           [left, right, crossbar]     two full-depth wings + mid connector
 *   cross       [horizontal, vertical]      + shape, both bars centred
 *   stepped     [step]                      each floor's depth shrinks by
 *                                           `step` from the BACK — terraces
 *   splitLevel  [left width]                left mass full height, right mass
 *                                           ceil(floors/2) floors
 */
export const formSchema = z.enum([
  'bar',
  'L',
  'U',
  'courtyard',
  'point',
  'T',
  'H',
  'cross',
  'stepped',
  'splitLevel',
])

/**
 * Roof shape, applied per wing at the top of its mass. `pitchDeg` is the
 * slope from horizontal and is ignored for `flat`. "Pitched" in plain
 * language is `gabled` here: the everyday dual-slope roof (ridge along the
 * wing, vertical gable ends); `hipped` slopes on all four sides; `monoPitch`
 * is a single plane rising across the wing's short span.
 */
export const roofTypeSchema = z.enum(['flat', 'gabled', 'hipped', 'monoPitch'])

export const roofSchema = z.strictObject({
  type: roofTypeSchema,
  /** Roof slope in degrees from horizontal. */
  pitchDeg: z.number().finite().min(5).max(60).default(30),
})

/**
 * Sensible floor caps per typology. The schema rejects a floor count above
 * the cap — plain guidance encoded as validation, not a compliance claim.
 */
export const MAX_FLOORS: Record<Typology, number> = {
  house: 4,
  school: 8,
  shop: 5,
  apartment: 40,
}

export const buildingSchema = z
  .strictObject({
    typology: typologySchema,
    form: formSchema,
    floors: z.number().int().min(1).max(50),
    /** Default floor-to-floor height in metres. */
    floorHeight: z.number().finite().min(2).max(6),
    /**
     * Optional per-floor overrides, ground floor first. Floors beyond the
     * array's length use `floorHeight`; entries beyond `floors` are ignored.
     */
    floorHeights: z.array(z.number().finite().min(2).max(6)).max(50).optional(),
    /** Overall footprint envelope in metres. */
    footprint: z.strictObject({
      width: length,
      depth: length,
    }),
    /** Wing thickness in metres, one entry per wing in form order (see formSchema). */
    wingDepths: z.array(length).min(1).max(4),
    /** Rotation of the building on the plot, degrees counterclockwise in plan. */
    rotationDeg: z.number().finite().min(-180).max(180).default(0),
    /** Offset of the envelope centre from the plot centroid, metres. */
    offset: z.strictObject({
      x: z.number().finite().min(-500).max(500),
      y: z.number().finite().min(-500).max(500),
    }).default({ x: 0, y: 0 }),
    /**
     * Minimum distance to keep between the building envelope and every plot
     * edge, metres. The engine clamps placement to honour it where possible.
     */
    setback: z.number().finite().min(0).max(100).default(0),
    roof: roofSchema.default({ type: 'flat', pitchDeg: 30 }),
  })
  .superRefine((b, ctx) => {
    if (b.floors > MAX_FLOORS[b.typology]) {
      ctx.addIssue({
        code: 'custom',
        path: ['floors'],
        message: `A ${b.typology} here supports at most ${MAX_FLOORS[b.typology]} floors.`,
      })
    }
  })

// -------------------------------------------------------------- SiteBlock

export const siteBlockTypeSchema = z.enum([
  'pool',
  'garden',
  'playground',
  'assemblyGround',
  'parking',
  'dropOff',
  'driveway',
  'boundaryWall',
  'planting',
])

export const siteBlockSchema = z.strictObject({
  type: siteBlockTypeSchema,
  /** Centre of the block, plot-local metres. */
  position: point2,
  width: length,
  depth: length,
  label: z.string().min(1),
})

// ---------------------------------------------------------------- Project

export const projectSchema = z.strictObject({
  plot: plotSchema,
  building: buildingSchema,
  siteBlocks: z.array(siteBlockSchema),
})

export type Plot = z.infer<typeof plotSchema>
export type Typology = z.infer<typeof typologySchema>
export type BuildingForm = z.infer<typeof formSchema>
export type RoofType = z.infer<typeof roofTypeSchema>
export type Roof = z.infer<typeof roofSchema>
export type Building = z.infer<typeof buildingSchema>
export type SiteBlockType = z.infer<typeof siteBlockTypeSchema>
export type SiteBlock = z.infer<typeof siteBlockSchema>
export type Project = z.infer<typeof projectSchema>

// --------------------------------------------------------- Defaults (FR-3)

/** Placement/roof fields shared by every typology's default building. */
const placementDefaults = {
  rotationDeg: 0,
  offset: { x: 0, y: 0 },
  setback: 0,
} as const

const buildingDefaults: Record<Typology, Building> = {
  house: {
    typology: 'house',
    form: 'bar',
    floors: 2,
    floorHeight: 3,
    footprint: { width: 12, depth: 8 },
    wingDepths: [8],
    ...placementDefaults,
    // Houses read as houses: the everyday dual-slope roof by default.
    roof: { type: 'gabled', pitchDeg: 30 },
  },
  school: {
    typology: 'school',
    form: 'L',
    floors: 1,
    floorHeight: 3.5,
    footprint: { width: 40, depth: 30 },
    wingDepths: [9],
    ...placementDefaults,
    roof: { type: 'flat', pitchDeg: 30 },
  },
  shop: {
    typology: 'shop',
    form: 'bar',
    floors: 1,
    floorHeight: 4,
    footprint: { width: 15, depth: 10 },
    wingDepths: [10],
    ...placementDefaults,
    roof: { type: 'flat', pitchDeg: 30 },
  },
  apartment: {
    typology: 'apartment',
    form: 'point',
    floors: 4,
    floorHeight: 3,
    footprint: { width: 20, depth: 15 },
    wingDepths: [15],
    ...placementDefaults,
    roof: { type: 'flat', pitchDeg: 30 },
  },
}

/** Generic rectangular pad sized so the typology's default building fits. */
const plotDefaults: Record<Typology, [number, number]> = {
  house: [30, 20],
  school: [80, 60],
  shop: [30, 20],
  apartment: [40, 30],
}

export function defaultBuilding(typology: Typology): Building {
  return structuredClone(buildingDefaults[typology])
}

export function defaultPlot(typology: Typology): Plot {
  const [w, d] = plotDefaults[typology]
  return { kind: 'edges', name: 'My plot', edgeLengths: [w, d, w, d], rotationDeg: 0 }
}

/** An instantly-valid project for the template fast door (FR-3, FR-11). */
export function defaultProject(typology: Typology): Project {
  return {
    plot: defaultPlot(typology),
    building: defaultBuilding(typology),
    siteBlocks: [],
  }
}
