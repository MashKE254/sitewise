import type { Roof } from '../schema/project.ts'

/** A 3D point in metres: plan x/y plus elevation z. */
export interface Vec3 {
  x: number
  y: number
  z: number
}

/** One planar roof face, vertices wound counterclockwise seen from outside. */
export type RoofFace = Vec3[]

/**
 * The exact roof solid for ONE rectangular wing (FR-7): pure data, no
 * renderer types. The rect is x0..x1 × y0..y1 in plan, walls topping out at
 * elevation `eave`; faces sit on that wall top. Returns null for flat.
 *
 * Orientation rules (deterministic, documented):
 * - The ridge runs along the rect's LONG axis; a square rect uses the
 *   x axis. Roof slope is pitchDeg from horizontal on every sloped face.
 * - gabled: two slopes to a full-length ridge, vertical triangular gable
 *   ends. Ridge rise = (short span / 2) · tan(pitch).
 * - hipped: like gabled but the ends slope too, at the same pitch, so the
 *   ridge is inset by (short span / 2) from each end; a square rect
 *   degenerates to an exact pyramid (the ridge becomes its apex point).
 * - monoPitch: one plane across the SHORT axis, low eave on the near side
 *   (min y — or min x for a y-long wing), high side rise =
 *   short span · tan(pitch). Closed by a vertical face at the high side
 *   and two triangular side cheeks.
 *
 * Faces are computed in a canonical frame (u = long axis, v = short axis)
 * and mapped back; for a y-long rect the mapping mirrors, so each face's
 * vertex order is reversed to keep outward winding.
 */
export function roofFaces(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  eave: number,
  roof: Roof,
): RoofFace[] | null {
  if (roof.type === 'flat') return null

  const alongX = x1 - x0 >= y1 - y0
  const [u0, u1, v0, v1] = alongX ? [x0, x1, y0, y1] : [y0, y1, x0, x1]
  const tan = Math.tan((roof.pitchDeg * Math.PI) / 180)
  const vm = (v0 + v1) / 2
  const halfSpan = (v1 - v0) / 2

  let faces: [number, number, number][][]
  switch (roof.type) {
    case 'gabled': {
      const zr = eave + halfSpan * tan
      faces = [
        [[u0, v0, eave], [u1, v0, eave], [u1, vm, zr], [u0, vm, zr]],
        [[u1, v1, eave], [u0, v1, eave], [u0, vm, zr], [u1, vm, zr]],
        [[u0, v1, eave], [u0, v0, eave], [u0, vm, zr]],
        [[u1, v0, eave], [u1, v1, eave], [u1, vm, zr]],
      ]
      break
    }
    case 'hipped': {
      const zr = eave + halfSpan * tan
      // Equal pitch on the ends insets the ridge by the half span; a
      // square rect leaves a zero-length ridge — a pyramid apex.
      const ua = u0 + halfSpan
      const ub = u1 - halfSpan
      faces =
        ua === ub
          ? [
              [[u0, v0, eave], [u1, v0, eave], [ua, vm, zr]],
              [[u1, v1, eave], [u0, v1, eave], [ua, vm, zr]],
              [[u0, v1, eave], [u0, v0, eave], [ua, vm, zr]],
              [[u1, v0, eave], [u1, v1, eave], [ua, vm, zr]],
            ]
          : [
              [[u0, v0, eave], [u1, v0, eave], [ub, vm, zr], [ua, vm, zr]],
              [[u1, v1, eave], [u0, v1, eave], [ua, vm, zr], [ub, vm, zr]],
              [[u0, v1, eave], [u0, v0, eave], [ua, vm, zr]],
              [[u1, v0, eave], [u1, v1, eave], [ub, vm, zr]],
            ]
      break
    }
    case 'monoPitch': {
      const zh = eave + (v1 - v0) * tan
      faces = [
        [[u0, v0, eave], [u1, v0, eave], [u1, v1, zh], [u0, v1, zh]],
        [[u1, v1, eave], [u0, v1, eave], [u0, v1, zh], [u1, v1, zh]],
        [[u0, v1, eave], [u0, v0, eave], [u0, v1, zh]],
        [[u1, v0, eave], [u1, v1, eave], [u1, v1, zh]],
      ]
      break
    }
  }

  return faces.map((face) => {
    const mapped = face.map(([u, v, z]) =>
      alongX ? { x: u, y: v, z } : { x: v, y: u, z },
    )
    // Swapping u/v mirrors the plan; reverse to restore outward winding.
    return alongX ? mapped : mapped.reverse()
  })
}
