import { getPosition } from 'suncalc'

/**
 * Real solar position for presentation lighting (FR-25). suncalc owns the
 * astronomy — never hand-rolled (see CLAUDE.md); this module only converts
 * its compass angles into a plan-local direction vector.
 *
 * Plot-local coordinates carry no geography, so the presentation layer
 * adopts one fixed convention: plan +y faces north (the plot's front edge
 * faces south). Sun direction is appearance input only — it never feeds
 * back into geometry.
 *
 * suncalc v2 units (confirmed against its source, not v1's radians):
 * degrees, azimuth clockwise from north (0 = N, 90 = E), altitude above
 * the horizon (negative at night). Dates are UTC instants.
 */

/** Unit vector pointing from the site toward the sun, plan-local. */
export interface SunDirection {
  /** Component along plan +x (east). */
  east: number
  /** Component along plan +y (north). */
  north: number
  /** Vertical component; negative when the sun is below the horizon. */
  up: number
}

export interface SunPosition {
  /** Degrees clockwise from north (0 = N, 90 = E, 180 = S, 270 = W). */
  azimuthDeg: number
  /** Degrees above the horizon; negative at night. */
  altitudeDeg: number
  direction: SunDirection
}

const DEG = Math.PI / 180

/** Direction toward a sky point given compass azimuth + altitude in degrees. */
export function sunDirection(azimuthDeg: number, altitudeDeg: number): SunDirection {
  const az = azimuthDeg * DEG
  const alt = altitudeDeg * DEG
  return {
    east: Math.sin(az) * Math.cos(alt),
    north: Math.cos(az) * Math.cos(alt),
    up: Math.sin(alt),
  }
}

/** Solar position at a UTC instant for a latitude/longitude in degrees. */
export function sunPosition(date: Date, latitude: number, longitude: number): SunPosition {
  const { azimuth, altitude } = getPosition(date, latitude, longitude)
  return {
    azimuthDeg: azimuth,
    altitudeDeg: altitude,
    direction: sunDirection(azimuth, altitude),
  }
}
