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
 * A plot is entered either as ordered edge lengths (rectangular or N-sided;
 * for 4-edge input the engine assumes opposite sides are parallel) or as
 * explicit vertices for arbitrary polygons. The engine resolves both to an
 * exact polygon — never an approximation (FR-6).
 */
export const plotSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('edges'),
    name: z.string().min(1),
    /** Edge lengths in metres, in order around the boundary. */
    edgeLengths: z.array(length).min(3),
  }),
  z.strictObject({
    kind: z.literal('vertices'),
    name: z.string().min(1),
    /** Vertices in order around the boundary, without a closing repeat. */
    vertices: z.array(point2).min(3),
  }),
])

// --------------------------------------------------------- Building (FR-3)

export const typologySchema = z.enum(['house', 'school', 'shop', 'apartment'])

export const formSchema = z.enum(['bar', 'L', 'U', 'courtyard', 'point'])

export const buildingSchema = z.strictObject({
  typology: typologySchema,
  form: formSchema,
  floors: z.number().int().min(1).max(50),
  /** Floor-to-floor height in metres. */
  floorHeight: z.number().finite().min(2).max(6),
  /** Overall footprint envelope in metres. */
  footprint: z.strictObject({
    width: length,
    depth: length,
  }),
  /**
   * Wing thickness in metres, one entry per wing in form order
   * (bar and point have 1 wing, L has 2, U has 3, courtyard 4).
   * If fewer entries than wings are given, the engine reuses the last.
   */
  wingDepths: z.array(length).min(1).max(4),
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
export type Building = z.infer<typeof buildingSchema>
export type SiteBlockType = z.infer<typeof siteBlockTypeSchema>
export type SiteBlock = z.infer<typeof siteBlockSchema>
export type Project = z.infer<typeof projectSchema>

// --------------------------------------------------------- Defaults (FR-3)

const buildingDefaults: Record<Typology, Building> = {
  house: {
    typology: 'house',
    form: 'bar',
    floors: 2,
    floorHeight: 3,
    footprint: { width: 12, depth: 8 },
    wingDepths: [8],
  },
  school: {
    typology: 'school',
    form: 'L',
    floors: 1,
    floorHeight: 3.5,
    footprint: { width: 40, depth: 30 },
    wingDepths: [9],
  },
  shop: {
    typology: 'shop',
    form: 'bar',
    floors: 1,
    floorHeight: 4,
    footprint: { width: 15, depth: 10 },
    wingDepths: [10],
  },
  apartment: {
    typology: 'apartment',
    form: 'point',
    floors: 4,
    floorHeight: 3,
    footprint: { width: 20, depth: 15 },
    wingDepths: [15],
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
  return { kind: 'edges', name: 'My plot', edgeLengths: [w, d, w, d] }
}

/** An instantly-valid project for the template fast door (FR-3, FR-11). */
export function defaultProject(typology: Typology): Project {
  return {
    plot: defaultPlot(typology),
    building: defaultBuilding(typology),
    siteBlocks: [],
  }
}
