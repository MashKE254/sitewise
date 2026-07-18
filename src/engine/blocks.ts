import { booleanPointInPolygon, point as turfPoint, polygon as turfPolygon } from '@turf/turf'
import type { Plot, SiteBlock, SiteBlockType } from '../schema/project.ts'
import { plotPolygon } from './plot.ts'
import {
  boundingBox,
  clampToHalfPlanes,
  polygonCentroid,
  rectHalfPlanes,
  rectPolygon,
  toRing,
  type Vec2,
} from './geometry.ts'

/** A resolved, clamped site block (FR-8, FR-20). */
export interface SiteBlockShape {
  type: SiteBlockType
  label: string
  /** Clamped centre, plot coordinates in metres. */
  position: Vec2
  width: number
  depth: number
  /** Counterclockwise rectangle corners. */
  polygon: Vec2[]
}

/**
 * Resolve site blocks to labelled rectangles clamped inside the plot
 * boundary (FR-8). Pure function; input order is preserved.
 *
 * Each block is first size-clamped to the plot's bounding box, then, if any
 * corner falls outside the plot polygon (turf point-in-polygon — turf
 * measures, it does not decide the placement), its centre is moved the
 * MINIMUM distance that brings the whole rectangle inside, computed exactly
 * against the plot's edge half-planes. For a concave vertex plot this
 * constraint set is the polygon's kernel, which is conservative: the result
 * is always inside, possibly stricter than necessary. If no placement
 * exists (a block too large for a narrow plot), the block deterministically
 * falls back to the plot centroid and may overhang.
 */
export function siteBlockShapes(plot: Plot, blocks: SiteBlock[]): SiteBlockShape[] {
  const poly = plotPolygon(plot)
  const bbox = boundingBox(poly)
  const ring = turfPolygon([toRing(poly)])

  return blocks.map((block) => {
    const width = Math.min(block.width, bbox.maxX - bbox.minX)
    const depth = Math.min(block.depth, bbox.maxY - bbox.minY)

    const requested: Vec2 = { x: block.position.x, y: block.position.y }
    const corners = rectPolygon(requested, width, depth)
    const inside = corners.every((corner) =>
      booleanPointInPolygon(turfPoint([corner.x, corner.y]), ring),
    )

    let position = requested
    if (!inside) {
      position =
        clampToHalfPlanes(requested, rectHalfPlanes(poly, width, depth)) ??
        polygonCentroid(poly)
    }

    return {
      type: block.type,
      label: block.label,
      position,
      width,
      depth,
      polygon: rectPolygon(position, width, depth),
    }
  })
}
