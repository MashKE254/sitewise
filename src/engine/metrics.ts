import type { Project } from '../schema/project.ts'
import { plotPolygon } from './plot.ts'
import { buildingMasses } from './building.ts'
import { polygonArea } from './geometry.ts'

/** Live project metrics (FR-9). All areas in m². */
export interface Metrics {
  siteArea: number
  /** Ground-floor building area: the plates of all masses sitting on grade. */
  footprint: number
  /** Σ plate area × storeys spanned, over every mass. */
  grossFloorArea: number
  /** footprint / siteArea × 100. */
  coveragePercent: number
}

/**
 * Compute site area, building footprint, gross floor area, and coverage %
 * for a project (FR-9). Pure function of the parameter object; areas are
 * exact planar measurements of the engine's own geometry. Wing plates are
 * disjoint by construction (see buildingMasses), so plain sums are exact:
 * footprint counts each ground-level plate once, and GFA counts every
 * plate once per storey it spans — which makes stepped terraces and
 * split-level masses come out right without special cases.
 */
export function metrics(project: Project): Metrics {
  const siteArea = polygonArea(plotPolygon(project.plot))

  let footprint = 0
  let grossFloorArea = 0
  for (const prism of buildingMasses(project.plot, project.building)) {
    const area = polygonArea(prism.footprint)
    if (prism.baseHeight === 0) footprint += area
    grossFloorArea += area * prism.floors
  }

  return {
    siteArea,
    footprint,
    grossFloorArea,
    coveragePercent: (footprint * 100) / siteArea,
  }
}
