import type { Plot } from '../schema/project.ts'
import { polygonCentroid, rotatePolygon, type Vec2 } from './geometry.ts'

export type { Vec2 } from './geometry.ts'

/**
 * Resolve a plot to its exact boundary polygon (FR-6).
 *
 * Returns the vertices in counterclockwise order in plan view (+x right,
 * +y from front toward back), without a closing repeat. Pure function of
 * the plot object: same input, identical output, always.
 *
 * Vertex plots pass through unchanged — the vertices ARE the geometry.
 *
 * Edge plots start with the first edge on the x-axis from the origin toward
 * +x and are resolved under a DOCUMENTED ASSUMPTION per edge count, because
 * side lengths alone never fix a polygon beyond the triangle:
 *
 *   3 edges — TRIANGLE, exact and unique (up to the mirror; we take the
 *   counterclockwise one). edgeLengths = [a, b, c] walked in order gives
 *   vertices (0,0), (a,0), (x,y) with x = (a² + c² − b²) / 2a and
 *   y = +√(c² − x²). If the triangle inequality fails (one edge ≥ the other
 *   two combined) the edges cannot close and we throw.
 *
 *   4 edges — PARALLEL-SIDES (trapezoid) ASSUMPTION. edgeLengths =
 *   [front, right, back, left], walked from the front-left corner, and the
 *   BACK EDGE IS ASSUMED PARALLEL TO THE FRONT at depth h. Four side
 *   lengths leave one degree of freedom; this assumption is what makes the
 *   solution unique, and it must be surfaced wherever 4-edge input is
 *   offered. With a=front, b=right, c=back, d=left and overhang e = a − c,
 *   closure gives xL = (d² − b² + e²) / (2e) and h = √(d² − xL²); if h is
 *   not a positive real number the edges cannot form such a trapezoid and
 *   we throw — never approximate. When e = 0 the shape is a parallelogram,
 *   underdetermined even under the assumption (the shear is free); we
 *   additionally assume no shear and resolve a rectangle, requiring b = d.
 *
 *   5+ edges — CYCLIC (concyclic-vertices) ASSUMPTION: the unique convex
 *   polygon with these side lengths in this order whose vertices all lie on
 *   one circle. N lengths leave N − 3 degrees of freedom; concyclicity is
 *   the canonical symmetric closure (it is also the maximum-area polygon
 *   for the given edge lengths). Such a polygon exists exactly when every
 *   edge is shorter than all the others combined; otherwise we throw. The
 *   circumradius is found by bisection to full double precision — the
 *   polygon itself is exact, the radius is resolved like any irrational
 *   (√, sin) to machine accuracy, deterministically.
 *
 *   NOTE — a REAL 5+-sided plot will generally NOT be cyclic: side lengths
 *   alone do not determine an irregular polygon, and this assumption is a
 *   plausible closure, not a survey. For accuracy on irregular plots the
 *   right input is explicit vertices (deed/survey coordinates), which pass
 *   through exactly. The UI surfaces this wherever 5+-edge input is
 *   offered.
 *
 * Finally, plot.rotationDeg rotates the resolved polygon counterclockwise
 * about its vertex-mean centroid — a bearing change of the SAME polygon;
 * lengths and area are untouched.
 */
export function plotPolygon(plot: Plot): Vec2[] {
  let polygon: Vec2[]
  if (plot.kind === 'vertices') {
    polygon = plot.vertices.map((v) => ({ x: v.x, y: v.y }))
  } else if (plot.edgeLengths.length === 3) {
    polygon = trianglePolygon(plot.edgeLengths as [number, number, number])
  } else if (plot.edgeLengths.length === 4) {
    polygon = trapezoidPolygon(plot.edgeLengths as [number, number, number, number])
  } else {
    polygon = cyclicPolygon(plot.edgeLengths)
  }

  // Falsy covers both 0 and a pre-schema object with the field absent.
  if (plot.rotationDeg) {
    polygon = rotatePolygon(polygon, plot.rotationDeg, polygonCentroid(polygon))
  }
  return polygon
}

/** Exact triangle from three side lengths — see plotPolygon docs. */
function trianglePolygon([a, b, c]: [number, number, number]): Vec2[] {
  const x = (a * a + c * c - b * b) / (2 * a)
  const ySquared = c * c - x * x
  if (ySquared <= 0) {
    throw new Error(
      `Edges ${a}/${b}/${c} cannot close into a triangle: each edge must be ` +
        'shorter than the other two combined.',
    )
  }
  return [
    { x: 0, y: 0 },
    { x: a, y: 0 },
    { x, y: Math.sqrt(ySquared) },
  ]
}

/** 4-edge trapezoid under the parallel-sides assumption — see plotPolygon docs. */
function trapezoidPolygon([a, b, c, d]: [number, number, number, number]): Vec2[] {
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

/** Half the central angle subtended by a chord of length L at radius R. */
const halfAngle = (L: number, R: number): number => Math.asin(Math.min(1, L / (2 * R)))

/**
 * Deterministic bisection for the circumradius: `f` is continuous with
 * opposite signs at lo/hi. 128 fixed halvings resolve the interval below
 * one ulp — same input, bit-identical output.
 */
function bisect(f: (R: number) => number, lo: number, hi: number): number {
  for (let i = 0; i < 128; i++) {
    const mid = (lo + hi) / 2
    if (f(mid) >= 0) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/**
 * N ≥ 5 edges under the cyclic assumption — see plotPolygon docs.
 *
 * With circumradius R, an edge of length L subtends a central angle
 * 2·asin(L/2R). Two regimes cover every solvable input:
 *
 *   A. Circumcentre inside: all central angles sum to 2π. The sum is
 *      strictly decreasing in R, from its maximum at R = Lmax/2, so a root
 *      exists iff that maximum ≥ 2π.
 *   B. One dominant edge (centre beyond it): the dominant edge's REFLEX arc
 *      closes the circle: asin(Lmax/2R) = Σ asin(Lᵢ/2R) over the others.
 *      Negative at R = Lmax/2 exactly when regime A has no root, positive
 *      as R → ∞ whenever Lmax < the rest combined — so one regime always
 *      applies.
 *
 * Vertices are laid on the circle at cumulative central angles, then
 * rigid-moved so edge 0 runs from the origin along +x, counterclockwise.
 */
function cyclicPolygon(edges: number[]): Vec2[] {
  const maxIndex = edges.reduce((m, L, i) => (L > edges[m] ? i : m), 0)
  const Lmax = edges[maxIndex]
  const restSum = edges.reduce((s, L, i) => (i === maxIndex ? s : s + L), 0)
  if (Lmax >= restSum) {
    throw new Error(
      `Edge ${maxIndex + 1} (${Lmax} m) is as long as all the others ` +
        'combined — the edges cannot close into a polygon.',
    )
  }

  const Rmin = Lmax / 2
  const angleSum = (R: number): number =>
    edges.reduce((s, L) => s + 2 * halfAngle(L, R), 0)

  let R: number
  let reflexMax = false
  if (angleSum(Rmin) >= 2 * Math.PI) {
    // Regime A. angleSum(R) − 2π falls from ≥ 0 toward −2π; double the
    // upper bound until it is negative, then bisect.
    let hi = Math.max(1, Lmax)
    while (angleSum(hi) >= 2 * Math.PI) hi *= 2
    R = bisect((r) => angleSum(r) - 2 * Math.PI, Rmin, hi)
  } else {
    // Regime B. g(R) = Σ others − dominant is < 0 at Rmin, > 0 for large R.
    reflexMax = true
    const g = (r: number): number =>
      edges.reduce((s, L, i) => (i === maxIndex ? s : s + halfAngle(L, r)), 0) -
      halfAngle(Lmax, r)
    let hi = Math.max(1, Lmax)
    while (g(hi) <= 0) hi *= 2
    R = bisect((r) => -g(r), Rmin, hi)
  }

  // Central angle per edge; the dominant edge takes the reflex arc in
  // regime B. Normalising the sum to exactly 2π spreads the last ulp of
  // solver error evenly instead of dumping it on the closing edge.
  const angles = edges.map((L, i) =>
    reflexMax && i === maxIndex
      ? 2 * Math.PI - 2 * halfAngle(L, R)
      : 2 * halfAngle(L, R),
  )
  const total = angles.reduce((s, a) => s + a, 0)
  const scale = (2 * Math.PI) / total

  // Chord directions: edge i turns by the polygon's exterior angles; on a
  // circle, edge i's direction is φ + (angle_i)/2 past the previous. Build
  // vertices by walking chords directly — starting at the origin heading
  // +x, which IS the required placement, no rigid move needed. The heading
  // after edge i advances by (angle_i + angle_{i+1})/2 (exterior angle).
  const polygon: Vec2[] = []
  let x = 0
  let y = 0
  let heading = 0
  for (let i = 0; i < edges.length; i++) {
    polygon.push({ x, y })
    x += edges[i] * Math.cos(heading)
    y += edges[i] * Math.sin(heading)
    const a = angles[i] * scale
    const aNext = angles[(i + 1) % edges.length] * scale
    heading += (a + aNext) / 2
  }
  return polygon
}
