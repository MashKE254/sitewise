import { booleanPointInPolygon, point as turfPoint, polygon as turfPolygon } from '@turf/turf'
import type { Plot, SiteBlock, SiteBlockType } from '../schema/project.ts'
import { plotPolygon } from './plot.ts'
import {
  boundingBox,
  polygonCentroid,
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

/** n·c ≥ offset keeps a block-sized rectangle inside one plot edge. */
interface HalfPlane {
  nx: number
  ny: number
  offset: number
}

const EPS = 1e-9

/**
 * For each counterclockwise plot edge, the half-plane the block CENTRE must
 * satisfy so the whole width × depth rectangle stays inside that edge:
 * inward unit normal n, offset = n·p + |nx|·w/2 + |ny|·d/2.
 */
function centreHalfPlanes(plot: Vec2[], width: number, depth: number): HalfPlane[] {
  const planes: HalfPlane[] = []
  for (let i = 0; i < plot.length; i++) {
    const p = plot[i]
    const q = plot[(i + 1) % plot.length]
    const len = Math.hypot(q.x - p.x, q.y - p.y)
    if (len === 0) continue
    // Interior is to the left of a counterclockwise edge.
    const nx = -(q.y - p.y) / len
    const ny = (q.x - p.x) / len
    planes.push({
      nx,
      ny,
      offset:
        nx * p.x +
        ny * p.y +
        Math.abs(nx) * (width / 2) +
        Math.abs(ny) * (depth / 2),
    })
  }
  return planes
}

function feasible(c: Vec2, planes: HalfPlane[]): boolean {
  return planes.every((pl) => pl.nx * c.x + pl.ny * c.y >= pl.offset - EPS)
}

/**
 * Nearest point to `c` satisfying every half-plane — the exact solution of
 * a tiny 2D convex projection: the answer is `c` itself, `c` projected onto
 * one constraint line, or the intersection of two constraint lines. We
 * enumerate all candidates and take the closest feasible one. Deterministic:
 * ties resolve by scan order. Returns null when the region is empty.
 */
function clampCentre(c: Vec2, planes: HalfPlane[]): Vec2 | null {
  if (feasible(c, planes)) return c

  let best: Vec2 | null = null
  let bestD2 = Infinity
  const consider = (cand: Vec2): void => {
    if (!feasible(cand, planes)) return
    const d2 = (cand.x - c.x) ** 2 + (cand.y - c.y) ** 2
    if (d2 < bestD2) {
      best = cand
      bestD2 = d2
    }
  }

  for (const pl of planes) {
    const lambda = pl.offset - (pl.nx * c.x + pl.ny * c.y)
    consider({ x: c.x + lambda * pl.nx, y: c.y + lambda * pl.ny })
  }
  for (let i = 0; i < planes.length; i++) {
    for (let j = i + 1; j < planes.length; j++) {
      const a = planes[i]
      const b = planes[j]
      const det = a.nx * b.ny - b.nx * a.ny
      if (Math.abs(det) < 1e-12) continue
      consider({
        x: (a.offset * b.ny - b.offset * a.ny) / det,
        y: (a.nx * b.offset - b.nx * a.offset) / det,
      })
    }
  }
  return best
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
        clampCentre(requested, centreHalfPlanes(poly, width, depth)) ??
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
