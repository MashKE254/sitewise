import { describe, expect, it } from 'vitest'
import type { Building, Plot } from '../schema/project.ts'
import { defaultBuilding, defaultPlot } from '../schema/project.ts'
import { buildingMasses } from './building.ts'
import { polygonArea } from './geometry.ts'

const rectPlot = (w: number, d: number): Plot => ({
  kind: 'edges',
  name: 'p',
  edgeLengths: [w, d, w, d],
})

// Trapezoid [58, 40, 10, 40]: vertices (0,0) (58,0) (34,32) (24,32),
// vertex-mean centroid (29, 16).
const trapezoidPlot: Plot = { kind: 'edges', name: 'p', edgeLengths: [58, 40, 10, 40] }

describe('buildingMasses (FR-7)', () => {
  it('bar: house default on its default plot — 12×8 centred at (15, 10), height 2×3', () => {
    // Plot 30×20 → centroid (15,10); envelope x ∈ [9,21], y ∈ [6,14];
    // front wing depth 8 = envelope depth → full envelope strip.
    expect(buildingMasses(defaultPlot('house'), defaultBuilding('house'))).toEqual([
      {
        footprint: [
          { x: 9, y: 6 },
          { x: 21, y: 6 },
          { x: 21, y: 14 },
          { x: 9, y: 14 },
        ],
        holes: [],
        height: 6,
      },
    ])
  })

  it('bar on the trapezoid plot centres on the vertex-mean centroid (29, 16)', () => {
    // Envelope 12×8 centred at (29,16): x ∈ [23,35], y ∈ [12,20].
    expect(buildingMasses(trapezoidPlot, defaultBuilding('house'))).toEqual([
      {
        footprint: [
          { x: 23, y: 12 },
          { x: 35, y: 12 },
          { x: 35, y: 20 },
          { x: 23, y: 20 },
        ],
        holes: [],
        height: 6,
      },
    ])
  })

  it('L: school default on its default plot, single wing depth reused', () => {
    // Plot 80×60 → centroid (40,30); envelope 40×30 → origin (20,15).
    // Local L with wF = wL = 9: (0,0)(40,0)(40,9)(9,9)(9,30)(0,30).
    const [mass] = buildingMasses(defaultPlot('school'), defaultBuilding('school'))
    expect(mass).toEqual({
      footprint: [
        { x: 20, y: 15 },
        { x: 60, y: 15 },
        { x: 60, y: 24 },
        { x: 29, y: 24 },
        { x: 29, y: 45 },
        { x: 20, y: 45 },
      ],
      holes: [],
      height: 3.5,
    })
    // Hand area: 40×9 + 9×(30−9) = 360 + 189 = 549.
    expect(polygonArea(mass!.footprint)).toBe(549)
  })

  it('U: wings [front 5, left 4, right 3] in a 30×20 envelope on a 30×20 plot', () => {
    const building: Building = {
      typology: 'school',
      form: 'U',
      floors: 1,
      floorHeight: 3,
      footprint: { width: 30, depth: 20 },
      wingDepths: [5, 4, 3],
    }
    const [mass] = buildingMasses(rectPlot(30, 20), building)
    // Envelope covers the plot exactly, so local = plot coordinates.
    expect(mass).toEqual({
      footprint: [
        { x: 0, y: 0 },
        { x: 30, y: 0 },
        { x: 30, y: 20 },
        { x: 27, y: 20 },
        { x: 27, y: 5 },
        { x: 4, y: 5 },
        { x: 4, y: 20 },
        { x: 0, y: 20 },
      ],
      holes: [],
      height: 3,
    })
    // Hand area: 30×5 + (20−5)×(4+3) = 150 + 105 = 255.
    expect(polygonArea(mass!.footprint)).toBe(255)
  })

  it('courtyard: wings [front 3, left 4, right 5, back 6] leave a clockwise inner void', () => {
    const building: Building = {
      typology: 'house',
      form: 'courtyard',
      floors: 2,
      floorHeight: 3,
      footprint: { width: 30, depth: 20 },
      wingDepths: [3, 4, 5, 6],
    }
    const [mass] = buildingMasses(rectPlot(30, 20), building)
    // Hole x ∈ [4, 30−5], y ∈ [3, 20−6] = 21 × 11.
    expect(mass).toEqual({
      footprint: [
        { x: 0, y: 0 },
        { x: 30, y: 0 },
        { x: 30, y: 20 },
        { x: 0, y: 20 },
      ],
      holes: [
        [
          { x: 4, y: 14 },
          { x: 25, y: 14 },
          { x: 25, y: 3 },
          { x: 4, y: 3 },
        ],
      ],
      height: 6,
    })
  })

  it('courtyard whose wings consume the envelope degenerates to a solid prism', () => {
    const building: Building = {
      typology: 'house',
      form: 'courtyard',
      floors: 1,
      floorHeight: 3,
      footprint: { width: 30, depth: 20 },
      wingDepths: [15],
    }
    const [mass] = buildingMasses(rectPlot(30, 20), building)
    expect(mass!.holes).toEqual([])
    expect(polygonArea(mass!.footprint)).toBe(600)
  })

  it('point: apartment default is the full envelope — 20×15 at (20, 15), height 4×3', () => {
    // Plot 40×30 → centroid (20,15); envelope x ∈ [10,30], y ∈ [7.5,22.5].
    expect(buildingMasses(defaultPlot('apartment'), defaultBuilding('apartment'))).toEqual([
      {
        footprint: [
          { x: 10, y: 7.5 },
          { x: 30, y: 7.5 },
          { x: 30, y: 22.5 },
          { x: 10, y: 22.5 },
        ],
        holes: [],
        height: 12,
      },
    ])
  })

  it('is deterministic: same parameters, identical prisms', () => {
    const a = buildingMasses(defaultPlot('school'), defaultBuilding('school'))
    const b = buildingMasses(defaultPlot('school'), defaultBuilding('school'))
    expect(a).toEqual(b)
  })
})
