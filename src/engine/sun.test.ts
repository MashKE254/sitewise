import { describe, expect, it } from 'vitest'
import { sunDirection, sunPosition } from './sun.ts'

/**
 * sunDirection cases are hand-computed from the compass convention
 * (azimuth clockwise from north, altitude above horizon):
 *   az 90°, alt 0°  → due east on the horizon → (1, 0, 0)
 *   az 0°,  alt 45° → due north, halfway up   → (0, √2/2, √2/2)
 *   az 180°, alt −30° → due south, below horizon → (0, −cos30°, −1/2)
 * Assertions use 15 decimal places — full double precision short of the
 * exact-zero cases where cos(π/2) is 6.1e-17.
 */

const SQ2 = Math.SQRT1_2 // √2/2 = sin 45° = cos 45°

describe('sunDirection', () => {
  it('points due east for azimuth 90° on the horizon', () => {
    const d = sunDirection(90, 0)
    expect(d.east).toBeCloseTo(1, 15)
    expect(d.north).toBeCloseTo(0, 15)
    expect(d.up).toBeCloseTo(0, 15)
  })

  it('points due north, 45° up, for azimuth 0° altitude 45°', () => {
    const d = sunDirection(0, 45)
    expect(d.east).toBeCloseTo(0, 15)
    expect(d.north).toBeCloseTo(SQ2, 15)
    expect(d.up).toBeCloseTo(SQ2, 15)
  })

  it('points due south below the horizon for azimuth 180° altitude −30°', () => {
    const d = sunDirection(180, -30)
    expect(d.east).toBeCloseTo(0, 15)
    expect(d.north).toBeCloseTo(-Math.cos(Math.PI / 6), 15)
    expect(d.up).toBeCloseTo(-0.5, 15)
  })

  it('always returns a unit vector', () => {
    const d = sunDirection(295.779, 21.081)
    expect(Math.hypot(d.east, d.north, d.up)).toBeCloseTo(1, 15)
  })
})

/**
 * sunPosition regression pins: azimuth/altitude are a recorded reference run
 * of the installed suncalc for Nairobi (−1.286, 36.817) — the astronomy is
 * suncalc's, not ours, so the pin guards the wrapper and the units, and the
 * physical plausibility is asserted alongside: at local noon (09:00 UTC) on
 * the June solstice the sun stands high in the NNE (subsolar point at
 * 23.4° N, site just south of the equator); by 17:00 local it is low in
 * the WNW; at 23:00 local it is far below the horizon.
 */
describe('sunPosition (Nairobi reference pins)', () => {
  it('June solstice, local noon: high NNE sun', () => {
    const p = sunPosition(new Date('2026-06-21T09:00:00Z'), -1.286, 36.817)
    expect(p.azimuthDeg).toBeCloseTo(18.24125802925539, 9)
    expect(p.altitudeDeg).toBeCloseTo(63.89582894010793, 9)
    expect(p.direction.east).toBeCloseTo(0.13772973895181742, 12)
    expect(p.direction.north).toBeCloseTo(0.41789295006008403, 12)
    expect(p.direction.up).toBeCloseTo(0.8979955463688806, 12)
  })

  it('June solstice, 17:00 local: low WNW sun', () => {
    const p = sunPosition(new Date('2026-06-21T14:00:00Z'), -1.286, 36.817)
    expect(p.azimuthDeg).toBeCloseTo(295.77929228358335, 9)
    expect(p.altitudeDeg).toBeCloseTo(21.081784745688257, 9)
    expect(p.direction.east).toBeCloseTo(-0.8402052951857985, 12)
    expect(p.direction.up).toBeCloseTo(0.35970018892552985, 12)
  })

  it('June solstice, 23:00 local: sun far below the horizon', () => {
    const p = sunPosition(new Date('2026-06-21T20:00:00Z'), -1.286, 36.817)
    expect(p.altitudeDeg).toBeCloseTo(-57.62793950226365, 9)
    expect(p.direction.up).toBeLessThan(0)
  })
})
