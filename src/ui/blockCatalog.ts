import type { SiteBlockType } from '../schema/project.ts'

/**
 * The site-program palette (FR-19): one entry per placeable block type,
 * with its plain-language name and default size in metres. This is UI
 * vocabulary and parameter defaults only — placement and clamping are the
 * engine's job.
 */
export const BLOCK_CATALOG: Record<
  SiteBlockType,
  { label: string; width: number; depth: number }
> = {
  pool: { label: 'Swimming pool', width: 8, depth: 4 },
  garden: { label: 'Garden', width: 10, depth: 8 },
  playground: { label: 'Playground', width: 15, depth: 10 },
  assemblyGround: { label: 'Assembly ground', width: 20, depth: 15 },
  parking: { label: 'Parking', width: 15, depth: 10 },
  dropOff: { label: 'Drop-off', width: 10, depth: 6 },
  driveway: { label: 'Driveway', width: 12, depth: 3.5 },
  boundaryWall: { label: 'Boundary wall', width: 10, depth: 0.5 },
  planting: { label: 'Planting', width: 8, depth: 2 },
}

/** Palette display order, matching the FR-19 list. */
export const BLOCK_TYPES = Object.keys(BLOCK_CATALOG) as SiteBlockType[]
