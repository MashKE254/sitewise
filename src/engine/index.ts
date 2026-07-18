/**
 * The deterministic geometry engine (FR-5..FR-10): pure functions of the
 * schema. Parameters in, exact geometry out — no three, no react, no side
 * effects. @turf/turf is used for measurement only, never to decide shapes.
 */
export { plotPolygon } from './plot.ts'
export { buildingMasses, type Prism } from './building.ts'
export { roofFaces, type RoofFace, type Vec3 } from './roof.ts'
export { siteBlockShapes, type SiteBlockShape } from './blocks.ts'
export { metrics, type Metrics } from './metrics.ts'
export { sunDirection, sunPosition, type SunDirection, type SunPosition } from './sun.ts'
export { polygonArea, signedArea, type Vec2 } from './geometry.ts'
