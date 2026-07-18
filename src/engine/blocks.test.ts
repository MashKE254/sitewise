import { describe, expect, it } from 'vitest'
import type { Plot, SiteBlock } from '../schema/project.ts'
import { siteBlockShapes } from './blocks.ts'

const rectPlot: Plot = {
  kind: 'edges',
  name: 'p',
  edgeLengths: [30, 20, 30, 20],
  rotationDeg: 0,
}

// Trapezoid [58, 40, 10, 40]: vertices (0,0) (58,0) (34,32) (24,32).
// Left edge (24,32)→(0,0) has exact 3-4-5 inward unit normal (0.8, −0.6).
const trapezoidPlot: Plot = {
  kind: 'edges',
  name: 'p',
  edgeLengths: [58, 40, 10, 40],
  rotationDeg: 0,
}

const pool = (x: number, y: number, width = 8, depth = 4): SiteBlock => ({
  type: 'pool',
  position: { x, y },
  width,
  depth,
  label: 'Swimming pool',
})

describe('siteBlockShapes (FR-8, FR-20)', () => {
  it('leaves a block that already fits untouched, and carries type/label through', () => {
    const [shape] = siteBlockShapes(rectPlot, [pool(10, 10)])
    expect(shape).toEqual({
      type: 'pool',
      label: 'Swimming pool',
      position: { x: 10, y: 10 },
      width: 8,
      depth: 4,
      polygon: [
        { x: 6, y: 8 },
        { x: 14, y: 8 },
        { x: 14, y: 12 },
        { x: 6, y: 12 },
      ],
    })
  })

  it('clamps an overflowing block back by the minimum distance: (29,10) → (26,10)', () => {
    // 8-wide block: centre x may be at most 30 − 4 = 26.
    const [shape] = siteBlockShapes(rectPlot, [pool(29, 10)])
    expect(shape!.position).toEqual({ x: 26, y: 10 })
  })

  it('clamps a fully outside block into the nearest corner: (−5,−5) → (4,2)', () => {
    const [shape] = siteBlockShapes(rectPlot, [pool(-5, -5)])
    expect(shape!.position).toEqual({ x: 4, y: 2 })
  })

  it('size-clamps an oversized block to the plot and centres it: 40×50 → 30×20 at (15,10)', () => {
    const [shape] = siteBlockShapes(rectPlot, [pool(7, 3, 40, 50)])
    expect(shape!.width).toBe(30)
    expect(shape!.depth).toBe(20)
    expect(shape!.position).toEqual({ x: 15, y: 10 })
  })

  it('clamps against a slanted trapezoid edge exactly', () => {
    // 6×4 block at (2,16). Left-edge centre constraint:
    //   n = (0.8, −0.6), offset = n·(24,32) + 0.8·3 + 0.6·2 = 0 + 3.6
    //   n·c = 0.8·2 − 0.6·16 = −8   →   λ = 3.6 − (−8) = 11.6
    //   c′ = (2, 16) + 11.6·(0.8, −0.6) = (11.28, 9.04)
    const [shape] = siteBlockShapes(trapezoidPlot, [pool(2, 16, 6, 4)])
    expect(shape!.position.x).toBeCloseTo(11.28, 10)
    expect(shape!.position.y).toBeCloseTo(9.04, 10)
    expect(shape!.polygon[0]!.x).toBeCloseTo(8.28, 10)
    expect(shape!.polygon[0]!.y).toBeCloseTo(7.04, 10)
  })

  it('falls back to the plot centroid when no placement fits: 50×30 in the trapezoid → (29,16)', () => {
    // Hand check: front y ≥ 15 and left 0.8x − 0.6y ≥ 29 force x ≥ 47.5,
    // while right −0.8x − 0.6y ≥ −17.4 forces x ≤ 10.5 — empty region.
    const [shape] = siteBlockShapes(trapezoidPlot, [pool(10, 10, 50, 30)])
    expect(shape!.position).toEqual({ x: 29, y: 16 })
  })

  it('preserves block order and is deterministic', () => {
    const blocks = [pool(10, 10), pool(29, 10), pool(-5, -5)]
    const a = siteBlockShapes(rectPlot, blocks)
    const b = siteBlockShapes(rectPlot, blocks)
    expect(a).toEqual(b)
    expect(a.map((s) => s.position)).toEqual([
      { x: 10, y: 10 },
      { x: 26, y: 10 },
      { x: 4, y: 2 },
    ])
  })
})
