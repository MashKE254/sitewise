import type { Plot } from '../schema/project.ts'

/** A 2D point in metres, plot-local coordinates. */
export interface Vec2 {
  x: number
  y: number
}

/**
 * Resolve a plot to its exact boundary polygon (FR-6).
 *
 * Returns the vertices in counterclockwise order in plan view (+x right,
 * +y from front toward back), without a closing repeat. Pure function of
 * the plot object: same input, identical output, always.
 *
 * Vertex plots pass through unchanged — the vertices ARE the geometry.
 *
 * Edge plots with 4 edges are resolved under the PARALLEL-SIDES ASSUMPTION:
 *
 *   edgeLengths = [front, right, back, left], walked from the front-left
 *   corner: along the front, up the right side, across the back, down the
 *   left side. The front edge lies on the x-axis from the origin toward +x,
 *   and the BACK EDGE IS ASSUMED PARALLEL TO THE FRONT at depth h — the
 *   plot is a trapezoid. Four side lengths alone do not fix a quadrilateral;
 *   this assumption is what makes the solution unique, and it must be
 *   surfaced to the user wherever 4-edge input is offered.
 *
 *   With a=front, b=right, c=back, d=left and overhang e = a − c, closure
 *   gives the back-left vertex x-offset xL = (d² − b² + e²) / (2e) and
 *   depth h = √(d² − xL²). If h is not a positive real number the edges
 *   cannot form such a trapezoid and we throw — never approximate.
 *
 *   When e = 0 the shape is a parallelogram, which side lengths alone leave
 *   underdetermined (the shear angle is free); we additionally assume no
 *   shear and resolve it as a rectangle (h = d), which requires b = d.
 *
 * Edge plots with any other edge count are not yet supported and throw.
 */
export function plotPolygon(plot: Plot): Vec2[] {
  if (plot.kind === 'vertices') {
    return plot.vertices.map((v) => ({ x: v.x, y: v.y }))
  }

  const edges = plot.edgeLengths
  if (edges.length !== 4) {
    throw new Error(
      `Edge-length input with ${edges.length} edges is not yet supported; ` +
        'use 4 edges (front/back parallel) or explicit vertices.',
    )
  }

  const [a, b, c, d] = edges as [number, number, number, number]
  const e = a - c

  let xL: number
  let h: number
  if (e === 0) {
    if (b !== d) {
      throw new Error(
        `Edges ${a}/${b}/${c}/${d} cannot close: equal front and back ` +
          'require equal sides.',
      )
    }
    // Parallelogram case — assume no shear: a rectangle.
    xL = 0
    h = d
  } else {
    xL = (d * d - b * b + e * e) / (2 * e)
    const hSquared = d * d - xL * xL
    if (hSquared <= 0) {
      throw new Error(
        `Edges ${a}/${b}/${c}/${d} cannot form a trapezoid with parallel ` +
          'front and back.',
      )
    }
    h = Math.sqrt(hSquared)
  }

  return [
    { x: 0, y: 0 },
    { x: a, y: 0 },
    { x: xL + c, y: h },
    { x: xL, y: h },
  ]
}
