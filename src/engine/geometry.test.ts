import { describe, expect, it } from 'vitest'
import {
  boundingBox,
  polygonArea,
  polygonCentroid,
  rectPolygon,
  signedArea,
  translatePolygon,
} from './geometry.ts'

const rect30x20 = [
  { x: 0, y: 0 },
  { x: 30, y: 0 },
  { x: 30, y: 20 },
  { x: 0, y: 20 },
]

// Trapezoid from edges [58, 40, 10, 40]: 3-4-5 sides, exact vertices.
const trapezoid = [
  { x: 0, y: 0 },
  { x: 58, y: 0 },
  { x: 34, y: 32 },
  { x: 24, y: 32 },
]

describe('signedArea / polygonArea', () => {
  it('is +600 for the CCW 30×20 rectangle, −600 reversed', () => {
    expect(signedArea(rect30x20)).toBe(600)
    expect(signedArea([...rect30x20].reverse())).toBe(-600)
    expect(polygonArea([...rect30x20].reverse())).toBe(600)
  })

  it('measures the trapezoid exactly: (58 + 10) / 2 × 32 = 1088', () => {
    expect(polygonArea(trapezoid)).toBe(1088)
  })
})

describe('polygonCentroid', () => {
  it('is the vertex mean: (15, 10) for the rectangle, (29, 16) for the trapezoid', () => {
    expect(polygonCentroid(rect30x20)).toEqual({ x: 15, y: 10 })
    expect(polygonCentroid(trapezoid)).toEqual({ x: 29, y: 16 })
  })
})

describe('rectPolygon / translatePolygon / boundingBox', () => {
  it('builds a CCW rectangle around a centre', () => {
    expect(rectPolygon({ x: 10, y: 10 }, 8, 4)).toEqual([
      { x: 6, y: 8 },
      { x: 14, y: 8 },
      { x: 14, y: 12 },
      { x: 6, y: 12 },
    ])
  })

  it('translates exactly', () => {
    expect(translatePolygon(rect30x20, 5, -2)).toEqual([
      { x: 5, y: -2 },
      { x: 35, y: -2 },
      { x: 35, y: 18 },
      { x: 5, y: 18 },
    ])
  })

  it('bounds the trapezoid', () => {
    expect(boundingBox(trapezoid)).toEqual({ minX: 0, minY: 0, maxX: 58, maxY: 32 })
  })
})
