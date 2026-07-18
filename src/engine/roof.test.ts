import { describe, expect, it } from 'vitest'
import { roofFaces } from './roof.ts'

/** tan(30°) exactly as the engine computes it. */
const TAN30 = Math.tan((30 * Math.PI) / 180)

describe('roofFaces (FR-7)', () => {
  it('flat returns null — the prism lid is the roof', () => {
    expect(roofFaces(0, 0, 12, 8, 6, { type: 'flat', pitchDeg: 30 })).toBeNull()
  })

  it('gabled 12×8 at 30° from eave 6: ridge along x at y=4, rise 4·tan30', () => {
    // Short span 8 → half span 4 → ridge z = 6 + 4·tan30 ≈ 8.3094.
    const zr = 6 + 4 * TAN30
    expect(roofFaces(0, 0, 12, 8, 6, { type: 'gabled', pitchDeg: 30 })).toEqual([
      // Two slopes to the full-length ridge…
      [
        { x: 0, y: 0, z: 6 },
        { x: 12, y: 0, z: 6 },
        { x: 12, y: 4, z: zr },
        { x: 0, y: 4, z: zr },
      ],
      [
        { x: 12, y: 8, z: 6 },
        { x: 0, y: 8, z: 6 },
        { x: 0, y: 4, z: zr },
        { x: 12, y: 4, z: zr },
      ],
      // …closed by vertical gable triangles at both ends.
      [
        { x: 0, y: 8, z: 6 },
        { x: 0, y: 0, z: 6 },
        { x: 0, y: 4, z: zr },
      ],
      [
        { x: 12, y: 0, z: 6 },
        { x: 12, y: 8, z: 6 },
        { x: 12, y: 4, z: zr },
      ],
    ])
  })

  it('gabled on a y-long rect runs the ridge along y', () => {
    // 6×10 rect: long axis y, half span 3, ridge x = 3, z = 6 + 3·tan30.
    const zr = 6 + 3 * TAN30
    const faces = roofFaces(0, 0, 6, 10, 6, { type: 'gabled', pitchDeg: 30 })!
    expect(faces).toHaveLength(4)
    const ridge = faces.flat().filter((v) => v.z === zr)
    expect(ridge.length).toBe(6) // two slope quads + two gable apexes
    for (const v of ridge) {
      expect(v.x).toBe(3)
      expect(v.y === 0 || v.y === 5 || v.y === 10).toBe(true)
    }
    // Every other vertex sits on the eave.
    for (const v of faces.flat()) {
      expect(v.z === 6 || v.z === zr).toBe(true)
    }
  })

  it('hipped 12×8 at 30°: ridge inset by the half span — from (4,4) to (8,4)', () => {
    const zr = 6 + 4 * TAN30
    expect(roofFaces(0, 0, 12, 8, 6, { type: 'hipped', pitchDeg: 30 })).toEqual([
      // Long-side trapezoids…
      [
        { x: 0, y: 0, z: 6 },
        { x: 12, y: 0, z: 6 },
        { x: 8, y: 4, z: zr },
        { x: 4, y: 4, z: zr },
      ],
      [
        { x: 12, y: 8, z: 6 },
        { x: 0, y: 8, z: 6 },
        { x: 4, y: 4, z: zr },
        { x: 8, y: 4, z: zr },
      ],
      // …and sloped hip triangles at both ends.
      [
        { x: 0, y: 8, z: 6 },
        { x: 0, y: 0, z: 6 },
        { x: 4, y: 4, z: zr },
      ],
      [
        { x: 12, y: 0, z: 6 },
        { x: 12, y: 8, z: 6 },
        { x: 8, y: 4, z: zr },
      ],
    ])
  })

  it('hipped on a square degenerates to an exact pyramid — apex (4,4), four triangles', () => {
    const zr = 6 + 4 * TAN30
    const faces = roofFaces(0, 0, 8, 8, 6, { type: 'hipped', pitchDeg: 30 })!
    expect(faces).toEqual([
      [
        { x: 0, y: 0, z: 6 },
        { x: 8, y: 0, z: 6 },
        { x: 4, y: 4, z: zr },
      ],
      [
        { x: 8, y: 8, z: 6 },
        { x: 0, y: 8, z: 6 },
        { x: 4, y: 4, z: zr },
      ],
      [
        { x: 0, y: 8, z: 6 },
        { x: 0, y: 0, z: 6 },
        { x: 4, y: 4, z: zr },
      ],
      [
        { x: 8, y: 0, z: 6 },
        { x: 8, y: 8, z: 6 },
        { x: 4, y: 4, z: zr },
      ],
    ])
  })

  it('monoPitch 12×8 at 30°: one plane across the short span, high side at y=8', () => {
    // Rise over the FULL 8 m span: z = 6 + 8·tan30 ≈ 10.6188.
    const zh = 6 + 8 * TAN30
    expect(roofFaces(0, 0, 12, 8, 6, { type: 'monoPitch', pitchDeg: 30 })).toEqual([
      // The single slope…
      [
        { x: 0, y: 0, z: 6 },
        { x: 12, y: 0, z: 6 },
        { x: 12, y: 8, z: zh },
        { x: 0, y: 8, z: zh },
      ],
      // …a vertical face closing the high side…
      [
        { x: 12, y: 8, z: 6 },
        { x: 0, y: 8, z: 6 },
        { x: 0, y: 8, z: zh },
        { x: 12, y: 8, z: zh },
      ],
      // …and vertical side cheeks.
      [
        { x: 0, y: 8, z: 6 },
        { x: 0, y: 0, z: 6 },
        { x: 0, y: 8, z: zh },
      ],
      [
        { x: 12, y: 0, z: 6 },
        { x: 12, y: 8, z: 6 },
        { x: 12, y: 8, z: zh },
      ],
    ])
  })

  it('is deterministic: same inputs, identical faces', () => {
    const roof = { type: 'hipped', pitchDeg: 42 } as const
    expect(roofFaces(2, 3, 14, 9, 7.5, roof)).toEqual(roofFaces(2, 3, 14, 9, 7.5, roof))
  })
})
