import type { Building, Plot } from '../schema/project.ts'
import { plotPolygon } from './plot.ts'
import {
  polygonCentroid,
  translatePolygon,
  type Vec2,
} from './geometry.ts'

/** An extruded prism: a footprint polygon raised straight up (FR-7). */
export interface Prism {
  /** Counterclockwise outer boundary, plot coordinates in metres. */
  footprint: Vec2[]
  /** Clockwise hole rings (courtyard void), if any. */
  holes: Vec2[][]
  /** Extrusion height in metres: floors × floorHeight. */
  height: number
}

/**
 * Compute the building masses for a plot + building (FR-7). Pure function:
 * same parameters, identical prisms, always.
 *
 * Placement: the footprint envelope (width × depth) is axis-aligned and
 * centred on the plot polygon's vertex-mean centroid. The envelope may
 * overhang the plot — that is information for the user (and the coverage
 * metric), not an error.
 *
 * Forms, inside a local envelope with x ∈ [0, W], y ∈ [0, D] (front at
 * y = 0), using wingDepths in this order (missing entries reuse the last):
 *
 *   bar        [front]                    front strip, W × wF
 *   point      (wingDepths unused)        the full envelope, W × D
 *   L          [front, left]              front strip + left wing to the back
 *   U          [back, left, right]        back spine + side wings running
 *                                         forward — the U OPENS TO THE FRONT
 *                                         (the entrance/forecourt side)
 *   courtyard  [front, left, right, back] full envelope with an inner void
 *                                         (closed all round; no opening)
 *
 * Wing depths are clamped to the envelope; a form whose wings consume the
 * envelope degenerates deterministically to the solid envelope prism.
 */
export function buildingMasses(plot: Plot, building: Building): Prism[] {
  const W = building.footprint.width
  const D = building.footprint.depth
  const wing = (i: number): number =>
    building.wingDepths[Math.min(i, building.wingDepths.length - 1)]
  const height = building.floors * building.floorHeight

  const envelope: Vec2[] = [
    { x: 0, y: 0 },
    { x: W, y: 0 },
    { x: W, y: D },
    { x: 0, y: D },
  ]

  let footprint: Vec2[]
  let holes: Vec2[][] = []

  switch (building.form) {
    case 'point': {
      footprint = envelope
      break
    }
    case 'bar': {
      const wF = Math.min(wing(0), D)
      footprint = [
        { x: 0, y: 0 },
        { x: W, y: 0 },
        { x: W, y: wF },
        { x: 0, y: wF },
      ]
      break
    }
    case 'L': {
      const wF = Math.min(wing(0), D)
      const wL = Math.min(wing(1), W)
      if (wF >= D || wL >= W) {
        footprint = envelope
        break
      }
      footprint = [
        { x: 0, y: 0 },
        { x: W, y: 0 },
        { x: W, y: wF },
        { x: wL, y: wF },
        { x: wL, y: D },
        { x: 0, y: D },
      ]
      break
    }
    case 'U': {
      const wB = Math.min(wing(0), D)
      const wL = wing(1)
      const wR = wing(2)
      if (wB >= D || wL + wR >= W) {
        footprint = envelope
        break
      }
      footprint = [
        { x: 0, y: 0 },
        { x: wL, y: 0 },
        { x: wL, y: D - wB },
        { x: W - wR, y: D - wB },
        { x: W - wR, y: 0 },
        { x: W, y: 0 },
        { x: W, y: D },
        { x: 0, y: D },
      ]
      break
    }
    case 'courtyard': {
      const wF = wing(0)
      const wL = wing(1)
      const wR = wing(2)
      const wB = wing(3)
      footprint = envelope
      if (wL + wR < W && wF + wB < D) {
        // Hole ring is clockwise (opposite winding to the outer boundary).
        holes = [
          [
            { x: wL, y: D - wB },
            { x: W - wR, y: D - wB },
            { x: W - wR, y: wF },
            { x: wL, y: wF },
          ],
        ]
      }
      break
    }
  }

  const c = polygonCentroid(plotPolygon(plot))
  const dx = c.x - W / 2
  const dy = c.y - D / 2
  return [
    {
      footprint: translatePolygon(footprint, dx, dy),
      holes: holes.map((h) => translatePolygon(h, dx, dy)),
      height,
    },
  ]
}
