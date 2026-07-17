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
