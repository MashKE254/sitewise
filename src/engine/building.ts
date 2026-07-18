import type { Building, Plot } from '../schema/project.ts'
import { plotPolygon } from './plot.ts'
import {
  clampToHalfPlanes,
  polygonCentroid,
  rectHalfPlanes,
  type Vec2,
} from './geometry.ts'
import { roofFaces, type RoofFace } from './roof.ts'

export type { RoofFace, Vec3 } from './roof.ts'

/**
 * One extruded building mass (FR-7): a rectangular wing footprint raised
 * from baseHeight by height, plus optional roof faces on top.
 */
export interface Prism {
  /** Counterclockwise footprint, plot coordinates in metres. */
  footprint: Vec2[]
  /** Elevation of the prism's underside — 0 except for stepped floors. */
  baseHeight: number
  /** Wall (eave) height of this prism above its base, metres. */
  height: number
  /** Storeys this prism spans — its plate area counts this many times in GFA. */
  floors: number
  /** Absolute elevations of interior floor boundaries, for floor lines. */
  levels: number[]
  /** Roof solid faces sitting on the walls, or null for a flat roof. */
  roof: RoofFace[] | null
}

/** An axis-aligned wing rectangle in envelope-local coordinates. */
interface Rect {
  x0: number
  y0: number
  x1: number
  y1: number
}

/** A wing plus how many storeys it rises (before per-floor heights). */
interface Wing {
  rect: Rect
  floors: number
}

/**
 * Compute the building masses for a plot + building (FR-7). Pure function:
 * same parameters, identical prisms, always.
 *
 * FORMS. Each form decomposes into DISJOINT axis-aligned rectangular wings
 * inside a local envelope x ∈ [0, W], y ∈ [0, D] (front at y = 0), using
 * wingDepths in the order below (missing entries reuse the last). Wing
 * sizes are clamped to the envelope; a form whose wings consume the
 * envelope degenerates deterministically to the solid envelope prism.
 *
 *   bar        [front]                    front strip, W × wF
 *   point      (wingDepths unused)        the full envelope, W × D
 *   L          [front, left]              front strip + left wing to the back
 *   U          [back, left, right]        back spine + side wings running
 *                                         forward — the U OPENS TO THE FRONT
 *   courtyard  [front, left, right, back] four wings closed around an inner
 *                                         void (no opening)
 *   T          [front, stem]              front strip + a stem of width
 *                                         wingDepths[1] centred on x,
 *                                         running from the strip to the back
 *   H          [left, right, crossbar]    full-depth side wings + a mid
 *                                         connector of depth wingDepths[2]
 *                                         centred on y between them
 *   cross      [horizontal, vertical]     a full-depth vertical bar of width
 *                                         wingDepths[1] centred on x, plus
 *                                         the two arms of a full-width
 *                                         horizontal bar of depth
 *                                         wingDepths[0] centred on y
 *   stepped    [step]                     terraces: floor f is the envelope
 *                                         with its depth shrunk by f · step
 *                                         from the BACK; floors whose depth
 *                                         would vanish are omitted
 *   splitLevel [left width]               two masses: the left one full
 *                                         height, the right one
 *                                         ceil(floors / 2) storeys
 *
 * HEIGHTS. Storey f is floorHeights[f] when given, else floorHeight; a
 * wing spanning k storeys is as tall as the sum of its storey heights.
 *
 * ROOFS. Every wing carries the building's roof on top of its own
 * rectangle (see src/engine/roof.ts for the exact solids); on stepped
 * forms only the topmost terrace is roofed.
 *
 * PLACEMENT. The envelope is rotated by rotationDeg about its centre and
 * that centre is placed at the plot centroid + offset, then clamped the
 * minimum distance needed to keep the whole envelope at least `setback`
 * metres inside every plot edge (for a concave plot this constraint set is
 * the kernel — conservative). If no such placement exists (envelope or
 * setback too large for the plot), the centre falls back to centroid +
 * offset unclamped and the overhang is information for the user — and the
 * coverage metric — not an error.
 */
export function buildingMasses(plot: Plot, building: Building): Prism[] {
  const W = building.footprint.width
  const D = building.footprint.depth
  const wing = (i: number): number =>
    building.wingDepths[Math.min(i, building.wingDepths.length - 1)]

  const envelope: Rect = { x0: 0, y0: 0, x1: W, y1: D }
  const solid: Wing[] = [{ rect: envelope, floors: building.floors }]
  let wings: Wing[]

  switch (building.form) {
    case 'point': {
      wings = solid
      break
    }
    case 'bar': {
      const wF = Math.min(wing(0), D)
      wings = [{ rect: { x0: 0, y0: 0, x1: W, y1: wF }, floors: building.floors }]
      break
    }
    case 'L': {
      const wF = Math.min(wing(0), D)
      const wL = Math.min(wing(1), W)
      if (wF >= D || wL >= W) {
        wings = solid
        break
      }
      wings = [
        { rect: { x0: 0, y0: 0, x1: W, y1: wF }, floors: building.floors },
        { rect: { x0: 0, y0: wF, x1: wL, y1: D }, floors: building.floors },
      ]
      break
    }
    case 'U': {
      const wB = Math.min(wing(0), D)
      const wL = wing(1)
      const wR = wing(2)
      if (wB >= D || wL + wR >= W) {
        wings = solid
        break
      }
      wings = [
        { rect: { x0: 0, y0: D - wB, x1: W, y1: D }, floors: building.floors },
        { rect: { x0: 0, y0: 0, x1: wL, y1: D - wB }, floors: building.floors },
        { rect: { x0: W - wR, y0: 0, x1: W, y1: D - wB }, floors: building.floors },
      ]
      break
    }
    case 'courtyard': {
      const wF = wing(0)
      const wL = wing(1)
      const wR = wing(2)
      const wB = wing(3)
      if (wL + wR >= W || wF + wB >= D) {
        wings = solid
        break
      }
      wings = [
        { rect: { x0: 0, y0: 0, x1: W, y1: wF }, floors: building.floors },
        { rect: { x0: 0, y0: D - wB, x1: W, y1: D }, floors: building.floors },
        { rect: { x0: 0, y0: wF, x1: wL, y1: D - wB }, floors: building.floors },
        { rect: { x0: W - wR, y0: wF, x1: W, y1: D - wB }, floors: building.floors },
      ]
      break
    }
    case 'T': {
      const wF = Math.min(wing(0), D)
      const wS = Math.min(wing(1), W)
      if (wF >= D || wS >= W) {
        wings = wS >= W ? solid : [{ rect: { x0: 0, y0: 0, x1: W, y1: wF }, floors: building.floors }]
        break
      }
      wings = [
        { rect: { x0: 0, y0: 0, x1: W, y1: wF }, floors: building.floors },
        {
          rect: { x0: (W - wS) / 2, y0: wF, x1: (W + wS) / 2, y1: D },
          floors: building.floors,
        },
      ]
      break
    }
    case 'H': {
      const wL = wing(0)
      const wR = wing(1)
      const wC = Math.min(wing(2), D)
      if (wL + wR >= W || wC >= D) {
        wings = solid
        break
      }
      wings = [
        { rect: { x0: 0, y0: 0, x1: wL, y1: D }, floors: building.floors },
        { rect: { x0: W - wR, y0: 0, x1: W, y1: D }, floors: building.floors },
        {
          rect: { x0: wL, y0: (D - wC) / 2, x1: W - wR, y1: (D + wC) / 2 },
          floors: building.floors,
        },
      ]
      break
    }
    case 'cross': {
      const wH = Math.min(wing(0), D)
      const wV = Math.min(wing(1), W)
      if (wH >= D || wV >= W) {
        wings = solid
        break
      }
      const xa = (W - wV) / 2
      const xb = (W + wV) / 2
      const ya = (D - wH) / 2
      const yb = (D + wH) / 2
      wings = [
        { rect: { x0: xa, y0: 0, x1: xb, y1: D }, floors: building.floors },
        { rect: { x0: 0, y0: ya, x1: xa, y1: yb }, floors: building.floors },
        { rect: { x0: xb, y0: ya, x1: W, y1: yb }, floors: building.floors },
      ]
      break
    }
    case 'stepped':
    case 'splitLevel': {
      // Handled below — these vary floors per prism, not wings per plate.
      wings = solid
      break
    }
  }

  const heightOf = (f: number): number =>
    building.floorHeights?.[f] ?? building.floorHeight
  /** Elevation of the top of storey k − 1 (= sum of the first k storeys). */
  const levelAt = (k: number): number => {
    let z = 0
    for (let f = 0; f < k; f++) z += heightOf(f)
    return z
  }

  interface LocalPrism {
    rect: Rect
    baseHeight: number
    height: number
    floors: number
    levels: number[]
    roofed: boolean
  }

  let locals: LocalPrism[]
  if (building.form === 'stepped') {
    const step = wing(0)
    locals = []
    for (let f = 0; f < building.floors; f++) {
      const depth = D - f * step
      if (depth <= 0) break
      locals.push({
        rect: { x0: 0, y0: 0, x1: W, y1: depth },
        baseHeight: levelAt(f),
        height: heightOf(f),
        floors: 1,
        levels: [],
        roofed: false,
      })
    }
    // Only the topmost terrace carries the roof; the steps stay flat.
    locals[locals.length - 1].roofed = true
  } else if (building.form === 'splitLevel' && wing(0) < W) {
    const wL = wing(0)
    const rightFloors = Math.ceil(building.floors / 2)
    const mass = (rect: Rect, floors: number): LocalPrism => ({
      rect,
      baseHeight: 0,
      height: levelAt(floors),
      floors,
      levels: Array.from({ length: floors - 1 }, (_, f) => levelAt(f + 1)),
      roofed: true,
    })
    locals = [
      mass({ x0: 0, y0: 0, x1: wL, y1: D }, building.floors),
      mass({ x0: wL, y0: 0, x1: W, y1: D }, rightFloors),
    ]
  } else {
    locals = wings.map(({ rect, floors }) => ({
      rect,
      baseHeight: 0,
      height: levelAt(floors),
      floors,
      levels: Array.from({ length: floors - 1 }, (_, f) => levelAt(f + 1)),
      roofed: true,
    }))
  }

  // Placement: envelope centre at centroid + offset, clamped to keep the
  // rotated envelope `setback` inside every plot edge where possible.
  const polygon = plotPolygon(plot)
  const centroid = polygonCentroid(polygon)
  const requested: Vec2 = {
    x: centroid.x + building.offset.x,
    y: centroid.y + building.offset.y,
  }
  const centre =
    clampToHalfPlanes(
      requested,
      rectHalfPlanes(polygon, W, D, building.rotationDeg, building.setback),
    ) ?? requested

  const rad = (building.rotationDeg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const place = (x: number, y: number): Vec2 => {
    const dx = x - W / 2
    const dy = y - D / 2
    return {
      x: centre.x + dx * cos - dy * sin,
      y: centre.y + dx * sin + dy * cos,
    }
  }

  return locals.map((p) => ({
    footprint: [
      place(p.rect.x0, p.rect.y0),
      place(p.rect.x1, p.rect.y0),
      place(p.rect.x1, p.rect.y1),
      place(p.rect.x0, p.rect.y1),
    ],
    baseHeight: p.baseHeight,
    height: p.height,
    floors: p.floors,
    levels: p.levels,
    roof: p.roofed
      ? roofFaces(
          p.rect.x0,
          p.rect.y0,
          p.rect.x1,
          p.rect.y1,
          p.baseHeight + p.height,
          building.roof,
        )?.map((face) =>
          face.map((v) => {
            const q = place(v.x, v.y)
            return { x: q.x, y: q.y, z: v.z }
          }),
        ) ?? null
      : null,
  }))
}
