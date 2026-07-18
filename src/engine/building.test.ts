import { describe, expect, it } from 'vitest'
import type { Building, Plot } from '../schema/project.ts'
import { defaultBuilding, defaultPlot } from '../schema/project.ts'
import { buildingMasses, type Prism } from './building.ts'
import { polygonArea } from './geometry.ts'

const rectPlot = (w: number, d: number): Plot => ({
  kind: 'edges',
  name: 'p',
  edgeLengths: [w, d, w, d],
  rotationDeg: 0,
})

// Trapezoid [58, 40, 10, 40]: vertices (0,0) (58,0) (34,32) (24,32),
// vertex-mean centroid (29, 16).
const trapezoidPlot: Plot = {
  kind: 'edges',
  name: 'p',
  edgeLengths: [58, 40, 10, 40],
  rotationDeg: 0,
}

/** A flat-roofed, unrotated, centred single-storey bar to override from. */
const base = (over: Partial<Building>): Building => ({
  typology: 'house',
  form: 'bar',
  floors: 1,
  floorHeight: 3,
  footprint: { width: 12, depth: 8 },
  wingDepths: [8],
  rotationDeg: 0,
  offset: { x: 0, y: 0 },
  setback: 0,
  roof: { type: 'flat', pitchDeg: 30 },
  ...over,
})

/** Shorthand for a full-height ground prism with no roof. */
const groundPrism = (
  footprint: { x: number; y: number }[],
  height: number,
  floors: number,
  levels: number[],
): Prism => ({ footprint, baseHeight: 0, height, floors, levels, roof: null })

const rect = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]

const totalArea = (prisms: Prism[]): number =>
  prisms.reduce((s, p) => s + polygonArea(p.footprint), 0)

describe('buildingMasses — forms (FR-7)', () => {
  it('bar: house default on its default plot — 12×8 centred at (15, 10), 2 storeys of 3 m', () => {
    // Plot 30×20 → centroid (15,10); envelope x ∈ [9,21], y ∈ [6,14];
    // front wing depth 8 = envelope depth → full envelope strip.
    const [mass, ...rest] = buildingMasses(defaultPlot('house'), defaultBuilding('house'))
    expect(rest).toEqual([])
    expect(mass!.footprint).toEqual(rect(9, 6, 21, 14))
    expect(mass!.baseHeight).toBe(0)
    expect(mass!.height).toBe(6)
    expect(mass!.floors).toBe(2)
    expect(mass!.levels).toEqual([3])
    // House default roof is gabled at 30°: ridge along x at y = 10,
    // rise = (8/2)/2 · tan30 → z = 6 + 4·tan30 = 8.309401076758503.
    const zr = 6 + 4 * Math.tan((30 * Math.PI) / 180)
    expect(mass!.roof).toEqual([
      [
        { x: 9, y: 6, z: 6 },
        { x: 21, y: 6, z: 6 },
        { x: 21, y: 10, z: zr },
        { x: 9, y: 10, z: zr },
      ],
      [
        { x: 21, y: 14, z: 6 },
        { x: 9, y: 14, z: 6 },
        { x: 9, y: 10, z: zr },
        { x: 21, y: 10, z: zr },
      ],
      [
        { x: 9, y: 14, z: 6 },
        { x: 9, y: 6, z: 6 },
        { x: 9, y: 10, z: zr },
      ],
      [
        { x: 21, y: 6, z: 6 },
        { x: 21, y: 14, z: 6 },
        { x: 21, y: 10, z: zr },
      ],
    ])
  })

  it('bar on the trapezoid plot centres on the vertex-mean centroid (29, 16)', () => {
    // Envelope 12×8 centred at (29,16): x ∈ [23,35], y ∈ [12,20].
    const [mass] = buildingMasses(trapezoidPlot, base({ floors: 2 }))
    expect(mass!.footprint).toEqual(rect(23, 12, 35, 20))
    expect(mass!.height).toBe(6)
  })

  it('L: school default — front strip + left wing as two disjoint prisms', () => {
    // Plot 80×60 → centroid (40,30); envelope 40×30 → origin (20,15).
    // wF = wL = 9: strip 40×9 at the front, wing 9×21 behind it.
    const masses = buildingMasses(defaultPlot('school'), defaultBuilding('school'))
    expect(masses).toEqual([
      groundPrism(rect(20, 15, 60, 24), 3.5, 1, []),
      groundPrism(rect(20, 24, 29, 45), 3.5, 1, []),
    ])
    // Hand area: 40×9 + 9×21 = 360 + 189 = 549.
    expect(totalArea(masses)).toBe(549)
  })

  it('U opens to the front: wings [back 5, left 4, right 3] in a 30×20 envelope on a 30×20 plot', () => {
    const building = base({
      typology: 'school',
      form: 'U',
      footprint: { width: 30, depth: 20 },
      wingDepths: [5, 4, 3],
    })
    const masses = buildingMasses(rectPlot(30, 20), building)
    // Envelope covers the plot exactly, so local = plot coordinates.
    // Back spine y ∈ [15,20]; wings run forward to y = 0; open at front.
    expect(masses).toEqual([
      groundPrism(rect(0, 15, 30, 20), 3, 1, []),
      groundPrism(rect(0, 0, 4, 15), 3, 1, []),
      groundPrism(rect(27, 0, 30, 15), 3, 1, []),
    ])
    // Hand area: back 30×5 + wings (20−5)×(4+3) = 150 + 105 = 255.
    expect(totalArea(masses)).toBe(255)
  })

  it('courtyard: wings [front 3, left 4, right 5, back 6] close around the void', () => {
    const building = base({
      form: 'courtyard',
      floors: 2,
      footprint: { width: 30, depth: 20 },
      wingDepths: [3, 4, 5, 6],
    })
    const masses = buildingMasses(rectPlot(30, 20), building)
    expect(masses).toEqual([
      groundPrism(rect(0, 0, 30, 3), 6, 2, [3]),
      groundPrism(rect(0, 14, 30, 20), 6, 2, [3]),
      groundPrism(rect(0, 3, 4, 14), 6, 2, [3]),
      groundPrism(rect(25, 3, 30, 14), 6, 2, [3]),
    ])
    // Hand area: 30×3 + 30×6 + 4×11 + 5×11 = 90 + 180 + 44 + 55 = 369.
    expect(totalArea(masses)).toBe(369)
  })

  it('courtyard whose wings consume the envelope degenerates to the solid prism', () => {
    const building = base({
      form: 'courtyard',
      footprint: { width: 30, depth: 20 },
      wingDepths: [15],
    })
    const masses = buildingMasses(rectPlot(30, 20), building)
    expect(masses).toHaveLength(1)
    expect(totalArea(masses)).toBe(600)
  })

  it('point: apartment default is the full envelope — 20×15 at (20, 15), height 4×3', () => {
    const masses = buildingMasses(defaultPlot('apartment'), defaultBuilding('apartment'))
    expect(masses).toEqual([
      groundPrism(rect(10, 7.5, 30, 22.5), 12, 4, [3, 6, 9]),
    ])
  })

  it('T: front bar 30×6 + centred 8 m stem to the back — area 180 + 112 = 292', () => {
    const building = base({
      form: 'T',
      footprint: { width: 30, depth: 20 },
      wingDepths: [6, 8],
    })
    const masses = buildingMasses(rectPlot(30, 20), building)
    // Stem x ∈ [(30−8)/2, (30+8)/2] = [11, 19], y ∈ [6, 20].
    expect(masses).toEqual([
      groundPrism(rect(0, 0, 30, 6), 3, 1, []),
      groundPrism(rect(11, 6, 19, 20), 3, 1, []),
    ])
    expect(totalArea(masses)).toBe(292)
  })

  it('H: side wings [5, 6] + crossbar 4 centred on depth — area 100 + 120 + 76 = 296', () => {
    const building = base({
      form: 'H',
      footprint: { width: 30, depth: 20 },
      wingDepths: [5, 6, 4],
    })
    const masses = buildingMasses(rectPlot(30, 20), building)
    // Crossbar x ∈ [5, 24], y ∈ [(20−4)/2, (20+4)/2] = [8, 12].
    expect(masses).toEqual([
      groundPrism(rect(0, 0, 5, 20), 3, 1, []),
      groundPrism(rect(24, 0, 30, 20), 3, 1, []),
      groundPrism(rect(5, 8, 24, 12), 3, 1, []),
    ])
    expect(totalArea(masses)).toBe(296)
  })

  it('cross: vertical bar 10 wide + horizontal arms 6 deep — area 200 + 60 + 60 = 320', () => {
    const building = base({
      form: 'cross',
      footprint: { width: 30, depth: 20 },
      wingDepths: [6, 10],
    })
    const masses = buildingMasses(rectPlot(30, 20), building)
    // Vertical x ∈ [10, 20] full depth; arms y ∈ [7, 13] either side.
    expect(masses).toEqual([
      groundPrism(rect(10, 0, 20, 20), 3, 1, []),
      groundPrism(rect(0, 7, 10, 13), 3, 1, []),
      groundPrism(rect(20, 7, 30, 13), 3, 1, []),
    ])
    expect(totalArea(masses)).toBe(320)
  })

  it('stepped: 20×12, step 4 — terraces shrink from the back, one prism per storey', () => {
    const building = base({
      form: 'stepped',
      floors: 3,
      footprint: { width: 20, depth: 12 },
      wingDepths: [4],
    })
    // Plot 30×20 → centroid (15,10); envelope origin (5,4).
    const masses = buildingMasses(rectPlot(30, 20), building)
    expect(masses).toEqual([
      { footprint: rect(5, 4, 25, 16), baseHeight: 0, height: 3, floors: 1, levels: [], roof: null },
      { footprint: rect(5, 4, 25, 12), baseHeight: 3, height: 3, floors: 1, levels: [], roof: null },
      { footprint: rect(5, 4, 25, 8), baseHeight: 6, height: 3, floors: 1, levels: [], roof: null },
    ])
  })

  it('stepped omits storeys whose depth would vanish: 4 floors × step 4 on depth 12 → 3 prisms', () => {
    const building = base({
      form: 'stepped',
      floors: 4,
      footprint: { width: 20, depth: 12 },
      wingDepths: [4],
    })
    expect(buildingMasses(rectPlot(30, 20), building)).toHaveLength(3)
  })

  it('splitLevel: left mass full height, right mass ceil(floors/2) storeys', () => {
    const building = base({
      form: 'splitLevel',
      floors: 4,
      footprint: { width: 20, depth: 10 },
      wingDepths: [8],
    })
    // Plot 30×20 → centroid (15,10); envelope origin (5,5). Left 8 m wide
    // rises 4×3 = 12; right 12 m wide rises ceil(4/2) = 2 storeys = 6.
    const masses = buildingMasses(rectPlot(30, 20), building)
    expect(masses).toEqual([
      groundPrism(rect(5, 5, 13, 15), 12, 4, [3, 6, 9]),
      groundPrism(rect(13, 5, 25, 15), 6, 2, [3]),
    ])
  })
})

describe('buildingMasses — heights, rotation, offset, setback', () => {
  it('per-floor overrides: floorHeights [4, 2.5] with 3 floors → height 9.5, levels [4, 6.5]', () => {
    const building = base({ floors: 3, floorHeights: [4, 2.5] })
    const [mass] = buildingMasses(rectPlot(30, 20), building)
    expect(mass!.height).toBe(9.5)
    expect(mass!.levels).toEqual([4, 6.5])
  })

  it('rotates the envelope about its centre: 10×6 point block at 90°', () => {
    const building = base({
      form: 'point',
      footprint: { width: 10, depth: 6 },
      rotationDeg: 90,
    })
    // Centre (15,10); local corner (0,0) is offset (−5,−3), rotated 90°
    // → (3,−5) → (18,5); walking the rectangle counterclockwise from it:
    // (18,5) (18,15) (12,15) (12,5).
    const [mass] = buildingMasses(rectPlot(30, 20), building)
    const expected = [
      { x: 18, y: 5 },
      { x: 18, y: 15 },
      { x: 12, y: 15 },
      { x: 12, y: 5 },
    ]
    for (const [i, v] of expected.entries()) {
      expect(mass!.footprint[i]!.x).toBeCloseTo(v.x, 12)
      expect(mass!.footprint[i]!.y).toBeCloseTo(v.y, 12)
    }
    expect(polygonArea(mass!.footprint)).toBeCloseTo(60, 12)
  })

  it('rotates roof geometry with the building', () => {
    const building = base({
      form: 'point',
      footprint: { width: 10, depth: 6 },
      rotationDeg: 90,
      roof: { type: 'gabled', pitchDeg: 30 },
    })
    const [mass] = buildingMasses(rectPlot(30, 20), building)
    // Local ridge runs along x at y = 3, z = 3 + 3·tan30; rotated 90° the
    // ridge runs along plan y through x = 15: endpoints (15,5) and (15,15).
    const zr = 3 + 3 * Math.tan((30 * Math.PI) / 180)
    const ridge = mass!.roof!.flat().filter((v) => v.z === zr)
    expect(ridge.length).toBeGreaterThan(0)
    for (const v of ridge) {
      expect(v.x).toBeCloseTo(15, 12)
      expect([5, 15].some((y) => Math.abs(v.y - y) < 1e-9)).toBe(true)
    }
  })

  it('applies the offset, clamped so the envelope stays inside the plot: offset x 100 → centre (24, 10)', () => {
    // 12×8 envelope on the 30×20 plot: centre x may be at most 30 − 6 = 24.
    const building = base({ offset: { x: 100, y: 0 } })
    const [mass] = buildingMasses(rectPlot(30, 20), building)
    expect(mass!.footprint).toEqual(rect(18, 6, 30, 14))
  })

  it('honours the setback in the clamp: setback 2 → centre x at most 22', () => {
    const building = base({ offset: { x: 100, y: 0 }, setback: 2 })
    const [mass] = buildingMasses(rectPlot(30, 20), building)
    expect(mass!.footprint).toEqual(rect(16, 6, 28, 14))
  })

  it('falls back to the unclamped centre when no placement satisfies the setback', () => {
    // Setback 10 wants centre x ∈ [16, 14] — empty. The envelope stays
    // centred (overhang is information, not an error).
    const building = base({ setback: 10 })
    const [mass] = buildingMasses(rectPlot(30, 20), building)
    expect(mass!.footprint).toEqual(rect(9, 6, 21, 14))
  })

  it('is deterministic: same parameters, identical prisms', () => {
    const building = base({ form: 'H', wingDepths: [5, 6, 4], rotationDeg: 30 })
    const a = buildingMasses(rectPlot(30, 20), building)
    const b = buildingMasses(rectPlot(30, 20), building)
    expect(a).toEqual(b)
  })
})
