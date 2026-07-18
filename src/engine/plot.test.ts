import { describe, expect, it } from 'vitest'
import type { Plot } from '../schema/project.ts'
import { polygonArea, type Vec2 } from './geometry.ts'
import { plotPolygon } from './plot.ts'

const edgePlot = (edgeLengths: number[], rotationDeg = 0): Plot => ({
  kind: 'edges',
  name: 'p',
  edgeLengths,
  rotationDeg,
})

/** Walked edge lengths of a closed polygon, for round-trip checks. */
const edgeLengthsOf = (polygon: Vec2[]): number[] =>
  polygon.map((p, i) => {
    const q = polygon[(i + 1) % polygon.length]
    return Math.hypot(q.x - p.x, q.y - p.y)
  })

/** Circumcentre of three points — perpendicular-bisector intersection. */
const circumcentre = (a: Vec2, b: Vec2, c: Vec2): Vec2 => {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
  const a2 = a.x * a.x + a.y * a.y
  const b2 = b.x * b.x + b.y * b.y
  const c2 = c.x * c.x + c.y * c.y
  return {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  }
}

describe('plotPolygon — vertex plots (FR-6)', () => {
  it('passes explicit vertices through exactly, unchanged', () => {
    const vertices = [
      { x: 0, y: 0 },
      { x: 32, y: 0 },
      { x: 35, y: 18 },
      { x: 2, y: 22 },
      { x: -1, y: 10 },
    ]
    expect(
      plotPolygon({ kind: 'vertices', name: 'p', vertices, rotationDeg: 0 }),
    ).toEqual(vertices)
  })
})

describe('plotPolygon — 3 edges resolve as the exact triangle', () => {
  it('resolves the 3-4-5 right triangle: (0,0) (3,0) (3,4)', () => {
    // x = (a² + c² − b²)/2a = (9 + 25 − 16)/6 = 3; y = √(25 − 9) = 4.
    expect(plotPolygon(edgePlot([3, 4, 5]))).toEqual([
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 3, y: 4 },
    ])
  })

  it('throws when one edge is at least the other two combined', () => {
    expect(() => plotPolygon(edgePlot([10, 4, 5]))).toThrow(/cannot close/)
    // Degenerate (equality) is also rejected — zero-area is not a plot.
    expect(() => plotPolygon(edgePlot([9, 4, 5]))).toThrow(/cannot close/)
  })
})

describe('plotPolygon — 5+ edges under the cyclic assumption', () => {
  it('resolves six 10 m edges to the exact regular hexagon', () => {
    // Regular hexagon, side 10, first edge on the x-axis. Walking with 60°
    // exterior turns: (0,0) (10,0) (15,5√3) (10,10√3) (0,10√3) (−5,5√3).
    const s3 = 5 * Math.sqrt(3)
    const expected = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 15, y: s3 },
      { x: 10, y: 2 * s3 },
      { x: 0, y: 2 * s3 },
      { x: -5, y: s3 },
    ]
    const polygon = plotPolygon(edgePlot([10, 10, 10, 10, 10, 10]))
    expect(polygon).toHaveLength(6)
    for (const [i, v] of expected.entries()) {
      expect(polygon[i]!.x).toBeCloseTo(v.x, 9)
      expect(polygon[i]!.y).toBeCloseTo(v.y, 9)
    }
    // Hand area: (3√3/2)·10² = 259.8076211353316.
    expect(polygonArea(polygon)).toBeCloseTo(259.8076211353316, 9)
  })

  it('resolves five 10 m edges to the regular pentagon (hand area)', () => {
    const polygon = plotPolygon(edgePlot([10, 10, 10, 10, 10]))
    // Hand area: (¼)√(25 + 10√5)·10² = 172.04774005889672.
    expect(polygonArea(polygon)).toBeCloseTo(172.04774005889672, 9)
    for (const len of edgeLengthsOf(polygon)) expect(len).toBeCloseTo(10, 9)
  })

  it('resolves a dominant-edge pentagon (10/3/3/3/3) — circumcentre outside', () => {
    const polygon = plotPolygon(edgePlot([10, 3, 3, 3, 3]))
    expect(polygon).toHaveLength(5)
    // Round-trip: the polygon reproduces every input length.
    const lengths = edgeLengthsOf(polygon)
    ;[10, 3, 3, 3, 3].forEach((L, i) => expect(lengths[i]).toBeCloseTo(L, 9))
    // Concyclic: every vertex is equidistant from one circumcentre.
    const c = circumcentre(polygon[0]!, polygon[1]!, polygon[2]!)
    const r = Math.hypot(polygon[0]!.x - c.x, polygon[0]!.y - c.y)
    for (const v of polygon) {
      expect(Math.hypot(v.x - c.x, v.y - c.y)).toBeCloseTo(r, 9)
    }
    // The centre sits outside (beyond the dominant edge, below the x-axis).
    expect(c.y).toBeLessThan(0)
    expect(polygonArea(polygon)).toBeGreaterThan(0)
  })

  it('throws when one edge is as long as all the others combined', () => {
    expect(() => plotPolygon(edgePlot([50, 1, 1, 1, 1]))).toThrow(/cannot close/)
  })
})

describe('plotPolygon — rotation about the centroid', () => {
  it('rotates the 30×20 rectangle 90° about (15, 10) exactly', () => {
    // (x,y) → (15 − (y−10), 10 + (x−15)) by hand:
    // (0,0)→(25,−5) (30,0)→(25,25) (30,20)→(5,25) (0,20)→(5,−5).
    const polygon = plotPolygon(edgePlot([30, 20, 30, 20], 90))
    const expected = [
      { x: 25, y: -5 },
      { x: 25, y: 25 },
      { x: 5, y: 25 },
      { x: 5, y: -5 },
    ]
    for (const [i, v] of expected.entries()) {
      expect(polygon[i]!.x).toBeCloseTo(v.x, 12)
      expect(polygon[i]!.y).toBeCloseTo(v.y, 12)
    }
    // Rotation is presentation of the same polygon: area unchanged.
    expect(polygonArea(polygon)).toBeCloseTo(600, 12)
  })

  it('rotates vertex plots too, about the vertex-mean centroid', () => {
    // Triangle (0,0)(6,0)(0,6), centroid (2,2); 180° → (4,4)(−2,4)(4,−2).
    const polygon = plotPolygon({
      kind: 'vertices',
      name: 'p',
      vertices: [
        { x: 0, y: 0 },
        { x: 6, y: 0 },
        { x: 0, y: 6 },
      ],
      rotationDeg: 180,
    })
    const expected = [
      { x: 4, y: 4 },
      { x: -2, y: 4 },
      { x: 4, y: -2 },
    ]
    for (const [i, v] of expected.entries()) {
      expect(polygon[i]!.x).toBeCloseTo(v.x, 12)
      expect(polygon[i]!.y).toBeCloseTo(v.y, 12)
    }
  })
})

describe('plotPolygon — 4-edge plots, front/back parallel (FR-6)', () => {
  it('resolves equal front/back with equal sides as an exact rectangle', () => {
    expect(plotPolygon(edgePlot([30, 20, 30, 20]))).toEqual([
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 20 },
      { x: 0, y: 20 },
    ])
  })

  it('resolves edges 45/42/28/40 to the hand-computed trapezoid', () => {
    // Hand calculation, a=45 b=42 c=28 d=40, e = a−c = 17:
    //   xL = (d² − b² + e²) / (2e) = (1600 − 1764 + 289) / 34 = 125/34
    //   h  = √(d² − xL²) = √(1600 − 15625/1156) = √1833975 / 34
    const xL = 125 / 34
    const h = Math.sqrt(1833975) / 34

    const [v0, v1, v2, v3] = plotPolygon(edgePlot([45, 42, 28, 40]))

    expect(v0).toEqual({ x: 0, y: 0 })
    expect(v1).toEqual({ x: 45, y: 0 })
    expect(v2!.x).toBeCloseTo(xL + 28, 12)
    expect(v2!.y).toBeCloseTo(h, 12)
    expect(v3!.x).toBeCloseTo(xL, 12)
    expect(v3!.y).toBeCloseTo(h, 12)

    // Round-trip: the resolved polygon reproduces all four input lengths.
    const dist = (p: { x: number; y: number }, q: { x: number; y: number }) =>
      Math.hypot(q.x - p.x, q.y - p.y)
    expect(dist(v0!, v1!)).toBeCloseTo(45, 12)
    expect(dist(v1!, v2!)).toBeCloseTo(42, 12)
    expect(dist(v2!, v3!)).toBeCloseTo(28, 12)
    expect(dist(v3!, v0!)).toBeCloseTo(40, 12)
  })

  it('is deterministic: same input gives identical output', () => {
    const plot: Plot = edgePlot([45, 42, 28, 40])
    expect(plotPolygon(plot)).toEqual(plotPolygon(plot))
  })

  it('throws when the sides are too short to span the overhang', () => {
    // e = 10−30 = −20, xL = (1 − 1 + 400)/(−40) = −10, h² = 1 − 100 < 0.
    expect(() => plotPolygon(edgePlot([10, 1, 30, 1]))).toThrow(
      /cannot form a trapezoid/,
    )
  })

  it('throws for equal front/back with unequal sides (cannot close)', () => {
    expect(() => plotPolygon(edgePlot([30, 20, 30, 25]))).toThrow(/cannot close/)
  })
})
