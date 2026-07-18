import { centroid as turfCentroid, polygon as turfPolygon } from '@turf/turf'

/** A 2D point in metres, plot-local coordinates. */
export interface Vec2 {
  x: number
  y: number
}

/** A polygon as a closed GeoJSON ring, for turf predicates only. */
export function toRing(polygon: Vec2[]): number[][] {
  const ring = polygon.map((v) => [v.x, v.y])
  ring.push([polygon[0].x, polygon[0].y])
  return ring
}

/**
 * Signed shoelace area in m²: positive for counterclockwise winding.
 *
 * Computed here rather than with turf: turf's area() is geodesic — it reads
 * coordinates as lon/lat degrees — so it is wrong for plot-local planar
 * metres. The shoelace formula is the exact planar measurement.
 */
export function signedArea(polygon: Vec2[]): number {
  let sum = 0
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i]
    const q = polygon[(i + 1) % polygon.length]
    sum += p.x * q.y - q.x * p.y
  }
  return sum / 2
}

/** Absolute polygon area in m². */
export function polygonArea(polygon: Vec2[]): number {
  return Math.abs(signedArea(polygon))
}

/** Vertex-mean centroid (turf.centroid) — measurement only. */
export function polygonCentroid(polygon: Vec2[]): Vec2 {
  const c = turfCentroid(turfPolygon([toRing(polygon)])).geometry.coordinates
  return { x: c[0], y: c[1] }
}

/** Axis-aligned rectangle around a centre, as a counterclockwise polygon. */
export function rectPolygon(center: Vec2, width: number, depth: number): Vec2[] {
  const hw = width / 2
  const hd = depth / 2
  return [
    { x: center.x - hw, y: center.y - hd },
    { x: center.x + hw, y: center.y - hd },
    { x: center.x + hw, y: center.y + hd },
    { x: center.x - hw, y: center.y + hd },
  ]
}

export function translatePolygon(polygon: Vec2[], dx: number, dy: number): Vec2[] {
  return polygon.map((v) => ({ x: v.x + dx, y: v.y + dy }))
}

/** Rotate a point counterclockwise by `deg` degrees about `about`. */
export function rotatePoint(p: Vec2, deg: number, about: Vec2): Vec2 {
  const rad = (deg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const x = p.x - about.x
  const y = p.y - about.y
  return {
    x: about.x + x * cos - y * sin,
    y: about.y + x * sin + y * cos,
  }
}

/** Rotate a polygon counterclockwise by `deg` degrees about `about`. */
export function rotatePolygon(polygon: Vec2[], deg: number, about: Vec2): Vec2[] {
  return polygon.map((v) => rotatePoint(v, deg, about))
}

// ------------------------------------------------- rectangle-in-polygon clamp

/** n·c ≥ offset — a constraint the rectangle's CENTRE must satisfy. */
export interface HalfPlane {
  nx: number
  ny: number
  offset: number
}

const CLAMP_EPS = 1e-9

/**
 * For each counterclockwise polygon edge, the half-plane a rectangle's
 * centre must satisfy so the whole width × depth rectangle — rotated by
 * `rotationDeg` counterclockwise — stays at least `margin` metres inside
 * that edge: inward unit normal n, offset = n·p + margin + the rotated
 * rectangle's support radius in direction n (|n·u|·w/2 + |n·v|·d/2 with
 * u, v the rectangle's axes).
 */
export function rectHalfPlanes(
  polygon: Vec2[],
  width: number,
  depth: number,
  rotationDeg = 0,
  margin = 0,
): HalfPlane[] {
  const rad = (rotationDeg * Math.PI) / 180
  const ux = Math.cos(rad)
  const uy = Math.sin(rad)
  const planes: HalfPlane[] = []
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i]
    const q = polygon[(i + 1) % polygon.length]
    const len = Math.hypot(q.x - p.x, q.y - p.y)
    if (len === 0) continue
    // Interior is to the left of a counterclockwise edge.
    const nx = -(q.y - p.y) / len
    const ny = (q.x - p.x) / len
    const support =
      Math.abs(nx * ux + ny * uy) * (width / 2) +
      Math.abs(nx * -uy + ny * ux) * (depth / 2)
    planes.push({ nx, ny, offset: nx * p.x + ny * p.y + margin + support })
  }
  return planes
}

export function satisfiesHalfPlanes(c: Vec2, planes: HalfPlane[]): boolean {
  return planes.every((pl) => pl.nx * c.x + pl.ny * c.y >= pl.offset - CLAMP_EPS)
}

/**
 * Nearest point to `c` satisfying every half-plane — the exact solution of
 * a tiny 2D convex projection: the answer is `c` itself, `c` projected onto
 * one constraint line, or the intersection of two constraint lines. We
 * enumerate all candidates and take the closest feasible one. Deterministic:
 * ties resolve by scan order. Returns null when the region is empty.
 */
export function clampToHalfPlanes(c: Vec2, planes: HalfPlane[]): Vec2 | null {
  if (satisfiesHalfPlanes(c, planes)) return c

  let best: Vec2 | null = null
  let bestD2 = Infinity
  const consider = (cand: Vec2): void => {
    if (!satisfiesHalfPlanes(cand, planes)) return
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

export interface BoundingBox {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export function boundingBox(polygon: Vec2[]): BoundingBox {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const v of polygon) {
    minX = Math.min(minX, v.x)
    minY = Math.min(minY, v.y)
    maxX = Math.max(maxX, v.x)
    maxY = Math.max(maxY, v.y)
  }
  return { minX, minY, maxX, maxY }
}
