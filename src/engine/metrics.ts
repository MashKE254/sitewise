import type { Project } from '../schema/project.ts'
import { plotPolygon } from './plot.ts'
import { buildingMasses } from './building.ts'
import { polygonArea } from './geometry.ts'

/** Live project metrics (FR-9). All areas in m². */
export interface Metrics {
  siteArea: number
  /** Ground-floor building area: outer footprints minus courtyard voids. */
  footprint: number
  /** Footprint × floors — floor plates are uniform through the building. */
  grossFloorArea: number
  /** footprint / siteArea × 100. */
  coveragePercent: number
}

/**
 * Compute site area, building footprint, gross floor area, and coverage %
 * for a project (FR-9). Pure function of the parameter object; areas are
 * exact planar measurements of the engine's own geometry.
 */
export function metrics(project: Project): Metrics {
  const siteArea = polygonArea(plotPolygon(project.plot))

  let footprint = 0
  for (const prism of buildingMasses(project.plot, project.building)) {
    footprint += polygonArea(prism.footprint)
    for (const hole of prism.holes) {
      footprint -= polygonArea(hole)
    }
  }

  return {
    siteArea,
    footprint,
    grossFloorArea: footprint * project.building.floors,
    coveragePercent: (footprint * 100) / siteArea,
  }
}
