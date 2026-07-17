import { describe, expect, it } from 'vitest'
import type { Plot } from '../schema/project.ts'
import { plotPolygon } from './plot.ts'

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
      plotPolygon({ kind: 'vertices', name: 'p', vertices }),
    ).toEqual(vertices)
  })
})

describe('plotPolygon — 4-edge plots, front/back parallel (FR-6)', () => {
  it('resolves equal front/back with equal sides as an exact rectangle', () => {
    expect(
      plotPolygon({ kind: 'edges', name: 'p', edgeLengths: [30, 20, 30, 20] }),
    ).toEqual([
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

    const [v0, v1, v2, v3] = plotPolygon({
      kind: 'edges',
      name: 'p',
      edgeLengths: [45, 42, 28, 40],
    })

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
    const plot: Plot = { kind: 'edges', name: 'p', edgeLengths: [45, 42, 28, 40] }
    expect(plotPolygon(plot)).toEqual(plotPolygon(plot))
  })

  it('throws when the sides are too short to span the overhang', () => {
    // e = 10−30 = −20, xL = (1 − 1 + 400)/(−40) = −10, h² = 1 − 100 < 0.
    expect(() =>
      plotPolygon({ kind: 'edges', name: 'p', edgeLengths: [10, 1, 30, 1] }),
    ).toThrow(/cannot form a trapezoid/)
  })

  it('throws for equal front/back with unequal sides (cannot close)', () => {
    expect(() =>
      plotPolygon({ kind: 'edges', name: 'p', edgeLengths: [30, 20, 30, 25] }),
    ).toThrow(/cannot close/)
  })

  it('throws for unsupported edge counts', () => {
    expect(() =>
      plotPolygon({ kind: 'edges', name: 'p', edgeLengths: [30, 20, 30] }),
    ).toThrow(/not yet supported/)
  })
})
