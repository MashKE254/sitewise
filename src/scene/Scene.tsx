import { useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { DragControls, Html, Line, OrbitControls, Sky } from '@react-three/drei'
import type { Project, SiteBlockType } from '../schema/project.ts'
import {
  buildingMasses,
  plotPolygon,
  siteBlockShapes,
  sunPosition,
  type Prism,
  type RoofFace,
  type SiteBlockShape,
  type Vec2,
} from '../engine/index.ts'

/**
 * The scene (FR-22, FR-23): massing mode — matte volumes with floor lines,
 * plot outline, labelled site blocks, live dimension labels — and the free
 * Level 2 presentation preview — the SAME engine geometry re-rendered with
 * PBR materials, a real sky, and sun-driven shadows. Entirely local: no
 * provider call exists on any path here (FR-26).
 *
 * This layer READS engine output and renders it — it never computes or owns
 * geometry. The only arithmetic here is presentational: mapping plan
 * coordinates into world space, midpoints for labels, window-band placement,
 * and camera framing.
 */

export type ViewMode = 'massing' | 'presentation'

/**
 * Default site location for the sun (FR-25) until plots are geolocated:
 * Nairobi. Presentation input only — never used for geometry.
 */
const SITE_LOCATION = { latitude: -1.286, longitude: 36.817 }

/**
 * Engine plan coordinates (x right, y front-to-back) to three.js world
 * (ground on XZ, +y up): the plot front lies at z = 0 facing the default
 * camera, the back recedes to -z.
 */
function toWorld(v: Vec2, height = 0): [number, number, number] {
  return [v.x, height, -v.y]
}

function planShape(outer: Vec2[]): THREE.Shape {
  return new THREE.Shape(outer.map((v) => new THREE.Vector2(v.x, v.y)))
}

function closedRing(ring: Vec2[], height: number): [number, number, number][] {
  return [...ring, ring[0]].map((v) => toWorld(v, height))
}

const formatNumber = (v: number): string =>
  v.toLocaleString(undefined, { maximumFractionDigits: 2 })

const formatMetres = (v: number): string => `${formatNumber(v)} m`

const BLOCK_COLORS: Record<SiteBlockType, string> = {
  pool: '#82c3e5',
  garden: '#9cc78e',
  playground: '#e6b473',
  assemblyGround: '#d9cfa6',
  parking: '#b6b6bd',
  dropOff: '#c9a6a0',
  driveway: '#c4bcae',
  boundaryWall: '#8d8478',
  planting: '#7ba878',
}

interface BlockStyle {
  color: string
  roughness: number
  metalness: number
}

/** Presentation reads: water, greenery, paving — appearance only. */
const PRESENTATION_BLOCK_STYLES: Record<SiteBlockType, BlockStyle> = {
  pool: { color: '#2f86c2', roughness: 0.08, metalness: 0.1 },
  garden: { color: '#4d7c3a', roughness: 1, metalness: 0 },
  playground: { color: '#d8b878', roughness: 1, metalness: 0 },
  assemblyGround: { color: '#c2b790', roughness: 1, metalness: 0 },
  parking: { color: '#84878c', roughness: 0.95, metalness: 0 },
  dropOff: { color: '#8f9296', roughness: 0.95, metalness: 0 },
  driveway: { color: '#9b948a', roughness: 0.95, metalness: 0 },
  boundaryWall: { color: '#a89d8e', roughness: 0.9, metalness: 0 },
  planting: { color: '#3e6d33', roughness: 1, metalness: 0 },
}

const labelStyle: CSSProperties = {
  font: '11px/1.4 ui-monospace, Consolas, monospace',
  color: '#2b2b33',
  background: 'rgba(255, 255, 255, 0.85)',
  border: '1px solid rgba(0, 0, 0, 0.15)',
  borderRadius: 3,
  padding: '1px 5px',
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
}

function PlotOutline({ polygon }: { polygon: Vec2[] }) {
  return (
    <Line points={closedRing(polygon, 0.05)} color="#3d3d46" lineWidth={2} />
  )
}

/** One dimension chip per plot edge, nudged outward from the edge midpoint. */
function EdgeDimensions({ polygon }: { polygon: Vec2[] }) {
  return (
    <>
      {polygon.map((p, i) => {
        const q = polygon[(i + 1) % polygon.length]
        const len = Math.hypot(q.x - p.x, q.y - p.y)
        if (len === 0) return null
        // Outward normal of a counterclockwise edge points to its right.
        const nx = (q.y - p.y) / len
        const ny = -(q.x - p.x) / len
        const mid: Vec2 = {
          x: (p.x + q.x) / 2 + nx * 2,
          y: (p.y + q.y) / 2 + ny * 2,
        }
        // pointerEvents none on the wrapper too — an Html chip is a DOM
        // element above the canvas and would otherwise swallow the pointer,
        // making orbit drags that start on it dead.
        return (
          <Html
            key={i}
            position={toWorld(mid, 0.1)}
            center
            zIndexRange={[10, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <div style={labelStyle}>{formatMetres(len)}</div>
          </Html>
        )
      })}
    </>
  )
}

function BuildingMass({ prism, presentation }: { prism: Prism; presentation: boolean }) {
  const shape = useMemo(() => planShape(prism.footprint), [prism])
  return (
    // Keyed per mode: the material set switches between a single material
    // and per-group slots, and a fresh mesh avoids stale slot state.
    <mesh
      key={presentation ? 'pbr' : 'matte'}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, prism.baseHeight, 0]}
      castShadow
      receiveShadow
    >
      <extrudeGeometry args={[shape, { depth: prism.height, bevelEnabled: false }]} />
      {presentation ? (
        // ExtrudeGeometry emits two material groups: 0 = the flat caps
        // (roof lid + hidden underside), 1 = the side walls.
        <>
          <meshStandardMaterial attach="material-0" color="#5d6165" roughness={0.7} metalness={0.08} />
          <meshStandardMaterial attach="material-1" color="#eae3d6" roughness={0.85} metalness={0} />
        </>
      ) : (
        <meshStandardMaterial color="#dcd8d0" roughness={1} metalness={0} />
      )}
    </mesh>
  )
}

/**
 * The engine's roof solid, rendered exactly as given: each planar face
 * becomes a triangle fan (all faces are convex quads or triangles). The
 * scene only maps plan coordinates into world space — it never shapes the
 * roof.
 */
function RoofSolid({ faces, presentation }: { faces: RoofFace[]; presentation: boolean }) {
  const geometry = useMemo(() => {
    const positions: number[] = []
    for (const face of faces) {
      for (let i = 1; i + 1 < face.length; i++) {
        for (const v of [face[0], face[i], face[i + 1]]) {
          positions.push(v.x, v.z, -v.y)
        }
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.computeVertexNormals()
    return geo
  }, [faces])
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      {presentation ? (
        <meshStandardMaterial color="#7d5a4a" roughness={0.8} metalness={0.02} side={THREE.DoubleSide} />
      ) : (
        <meshStandardMaterial color="#cfc9bf" roughness={1} metalness={0} side={THREE.DoubleSide} />
      )}
    </mesh>
  )
}

const glassMaterial = new THREE.MeshStandardMaterial({
  color: '#9dc3d4',
  roughness: 0.12,
  metalness: 0.35,
  transparent: true,
  opacity: 0.75,
})

/**
 * Presentation-only glass hint: a translucent window band per floor per
 * wall, a hair outside the wall face. Decorative overlay derived from the
 * exact prism — the model never owns these panels.
 */
function GlazingBands({ prism }: { prism: Prism }) {
  const panels = useMemo(() => {
    const out: {
      position: [number, number, number]
      yaw: number
      width: number
      height: number
    }[] = []
    // Storey boundaries straight from the engine — per-floor heights and
    // stepped base heights included.
    const boundaries = [
      prism.baseHeight,
      ...prism.levels,
      prism.baseHeight + prism.height,
    ]
    const sill = 0.9
    const ring = prism.footprint
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i]
      const q = ring[(i + 1) % ring.length]
      const len = Math.hypot(q.x - p.x, q.y - p.y)
      // End margins keep the band off the corners so they read as wall.
      const width = len - 1.6
      if (width < 0.8) continue
      // Outward normal of a counterclockwise edge.
      const nx = (q.y - p.y) / len
      const ny = -(q.x - p.x) / len
      const mx = (p.x + q.x) / 2 + nx * 0.04
      const my = (p.y + q.y) / 2 + ny * 0.04
      // Rotate the plane's +z normal onto the wall's outward normal.
      const yaw = Math.atan2(nx, -ny)
      for (let f = 0; f + 1 < boundaries.length; f++) {
        const bandH = Math.min(1.4, boundaries[f + 1] - boundaries[f] - sill - 0.3)
        if (bandH <= 0.2) continue
        out.push({
          position: [mx, boundaries[f] + sill + bandH / 2, -my],
          yaw,
          width,
          height: bandH,
        })
      }
    }
    return out
  }, [prism])
  return (
    <>
      {panels.map((panel, i) => (
        <mesh
          key={i}
          position={panel.position}
          rotation={[0, panel.yaw, 0]}
          material={glassMaterial}
        >
          <planeGeometry args={[panel.width, panel.height]} />
        </mesh>
      ))}
    </>
  )
}

/**
 * Real sky and sun (FR-25): suncalc position from date, time-of-day, and
 * the site location drives the sky dome and the shadow-casting sun light.
 * Time-of-day is interpreted in the viewer's local timezone.
 */
function PresentationLighting({
  sunDate,
  sunTime,
  size,
  target,
}: {
  sunDate: string
  sunTime: number
  size: number
  target: [number, number, number]
}) {
  const sun = useMemo(() => {
    const midnight = new Date(`${sunDate}T00:00:00`)
    const at = new Date(midnight.getTime() + sunTime * 3_600_000)
    return sunPosition(at, SITE_LOCATION.latitude, SITE_LOCATION.longitude)
  }, [sunDate, sunTime])
  // Plan (east, north, up) to world: east = +x, north = -z, up = +y.
  const d = sun.direction
  const sunWorld: [number, number, number] = [d.east, d.up, -d.north]
  const lightTarget = useMemo(() => new THREE.Object3D(), [])
  const dist = size * 2
  // Daylight fades in as the sun clears the horizon; night keeps a dim
  // hemisphere so the scene never goes fully black.
  const daylight = Math.min(1, Math.max(0, d.up) * 4)
  return (
    <>
      <Sky distance={size * 10} sunPosition={sunWorld} />
      <hemisphereLight args={['#cfe2f2', '#8f8a7a', 0.35 + 0.45 * daylight]} />
      <primitive object={lightTarget} position={target} />
      <directionalLight
        target={lightTarget}
        position={[
          target[0] + sunWorld[0] * dist,
          sunWorld[1] * dist,
          target[2] + sunWorld[2] * dist,
        ]}
        intensity={2 * daylight}
        color="#fff2df"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-size * 1.2}
        shadow-camera-right={size * 1.2}
        shadow-camera-top={size * 1.2}
        shadow-camera-bottom={-size * 1.2}
        shadow-camera-near={0.1}
        shadow-camera-far={size * 6}
        shadow-bias={-0.0004}
      />
    </>
  )
}

/** Horizontal outlines at the engine's interior floor levels up the mass. */
function FloorLines({ prism }: { prism: Prism }) {
  return (
    <>
      {prism.levels.map((h, i) => (
        <Line
          key={i}
          points={closedRing(prism.footprint, h)}
          color="#8a867e"
          lineWidth={1}
        />
      ))}
    </>
  )
}

interface SiteBlockViewProps {
  block: SiteBlockShape
  index: number
  /**
   * Index of the block that owns the current drag gesture. Overlapping
   * blocks all receive the same pointerdown (pointer capture defeats
   * r3f stopPropagation), so the nearest one claims the drag here and
   * the others stand down.
   */
  activeDragRef: RefObject<number | null>
  selected: boolean
  /** Presentation hides the label/outline chrome; drag still works. */
  presentation: boolean
  onSelect: () => void
  /** Requested new centre in plan metres; the store/engine clamp it. */
  onMove: (position: Vec2) => void
}

function SiteBlockView({
  block,
  index,
  activeDragRef,
  selected,
  presentation,
  onSelect,
  onMove,
}: SiteBlockViewProps) {
  const shape = useMemo(() => planShape(block.polygon), [block])
  // Plan centre at the instant the grab started; the gesture reports a
  // cumulative delta from that instant, not per-move increments.
  const dragStart = useRef(block.position)
  // Presentational stacking: later blocks sit a hair higher so overlapping
  // blocks never z-fight and the visually-top block is hit first.
  const lift = index * 0.002
  return (
    // The outer group stops the click ray here so selecting never also
    // selects an overlapping block behind this one.
    <group
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
    >
      <DragControls
        autoTransform={false}
        axisLock="y"
        onHover={(hovering) => {
          document.body.style.cursor = hovering ? 'grab' : 'auto'
        }}
        onDragStart={() => {
          if (activeDragRef.current !== null) return
          activeDragRef.current = index
          dragStart.current = block.position
          onSelect()
        }}
        onDrag={(localMatrix) => {
          if (activeDragRef.current !== index) return
          // autoTransform is off, so the group never moves itself and the
          // matrix carries only the drag delta. World x/z map to plan x/−y.
          const delta = new THREE.Vector3().setFromMatrixPosition(localMatrix)
          onMove({
            x: dragStart.current.x + delta.x,
            y: dragStart.current.y - delta.z,
          })
        }}
        onDragEnd={() => {
          if (activeDragRef.current === index) activeDragRef.current = null
        }}
      >
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02 + lift, 0]} receiveShadow>
          <shapeGeometry args={[shape]} />
          <meshStandardMaterial
            {...(presentation
              ? PRESENTATION_BLOCK_STYLES[block.type]
              : { color: BLOCK_COLORS[block.type], roughness: 1, metalness: 0 })}
          />
        </mesh>
        {!presentation && (
          <Line
            points={closedRing(block.polygon, 0.04 + lift)}
            color={selected ? '#2563eb' : '#55524c'}
            lineWidth={selected ? 2 : 1}
          />
        )}
        {/* pointerEvents none on the wrapper too: the label sits exactly
            where the block is grabbed, and must not swallow the drag. */}
        {!presentation && (
          <Html
            position={toWorld(block.position, 0.1)}
            center
            zIndexRange={[10, 0]}
            style={{ pointerEvents: 'none' }}
          >
            {/* Dimensions only on the selected block: neighbouring labels
                stay short so they don't smear into each other. */}
            <div style={labelStyle}>
              {selected
                ? `${block.label} · ${formatNumber(block.width)} × ${formatNumber(block.depth)} m`
                : block.label}
            </div>
          </Html>
        )}
      </DragControls>
    </group>
  )
}

export interface SceneProps {
  project: Project
  /** Massing vs Level 2 presentation — appearance only, same geometry. */
  viewMode: ViewMode
  /** Sun date (YYYY-MM-DD, local) and time of day in decimal hours. */
  sunDate: string
  sunTime: number
  selectedBlock: number | null
  onSelectBlock: (index: number | null) => void
  onMoveBlock: (index: number, position: Vec2) => void
}

export function Scene({
  project,
  viewMode,
  sunDate,
  sunTime,
  selectedBlock,
  onSelectBlock,
  onMoveBlock,
}: SceneProps) {
  const presentation = viewMode === 'presentation'
  const activeDragRef = useRef<number | null>(null)
  const polygon = useMemo(() => plotPolygon(project.plot), [project.plot])
  const plotShape = useMemo(() => planShape(polygon), [polygon])
  const masses = useMemo(
    () => buildingMasses(project.plot, project.building),
    [project.plot, project.building],
  )
  const blocks = useMemo(
    () => siteBlockShapes(project.plot, project.siteBlocks),
    [project.plot, project.siteBlocks],
  )

  // Camera framing from the plot's extent AND the building's height, so
  // tall towers stay in frame — presentation only. Frozen at mount:
  // parameter edits keep the user's camera; App remounts the scene when
  // the typology or height bucket changes, which reframes.
  const [{ target, cameraPosition, size }] = useState(() => {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const v of polygon) {
      minX = Math.min(minX, v.x)
      minY = Math.min(minY, v.y)
      maxX = Math.max(maxX, v.x)
      maxY = Math.max(maxY, v.y)
    }
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const height = project.building.floors * project.building.floorHeight
    // Frame for the TOP of the current 10 m height bucket, so growth
    // within the bucket (before App remounts) cannot poke out of frame.
    const extent = Math.max(
      Math.max(maxX - minX, maxY - minY),
      2 * Math.ceil(height / 10) * 10,
    )
    return {
      target: [cx, 0, -cy] as [number, number, number],
      cameraPosition: [cx + extent * 0.5, extent * 0.7, -cy + extent] as [
        number,
        number,
        number,
      ],
      size: extent,
    }
  })

  return (
    <Canvas
      shadows
      camera={{ position: cameraPosition, fov: 45, near: 0.1, far: size * 50 }}
      onPointerMissed={() => onSelectBlock(null)}
    >
      <color attach="background" args={['#f4f3f0']} />
      {presentation ? (
        <PresentationLighting
          sunDate={sunDate}
          sunTime={sunTime}
          size={size}
          target={target}
        />
      ) : (
        <>
          <hemisphereLight args={['#ffffff', '#b8b4ac', 1.1]} />
          <directionalLight position={[size, size * 1.5, size * 0.5]} intensity={1.2} />
        </>
      )}

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[target[0], -0.01, target[2]]}
        receiveShadow
      >
        <planeGeometry args={[size * 4, size * 4]} />
        <meshStandardMaterial
          color={presentation ? '#8a9471' : '#eae8e3'}
          roughness={1}
          metalness={0}
        />
      </mesh>
      {presentation && (
        // Lawn over the exact plot polygon, under blocks and building.
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow>
          <shapeGeometry args={[plotShape]} />
          <meshStandardMaterial color="#93a26f" roughness={1} metalness={0} />
        </mesh>
      )}

      <PlotOutline polygon={polygon} />
      {!presentation && <EdgeDimensions polygon={polygon} />}
      {masses.map((prism, i) => (
        <group key={i}>
          <BuildingMass prism={prism} presentation={presentation} />
          {prism.roof && <RoofSolid faces={prism.roof} presentation={presentation} />}
          {presentation ? (
            <GlazingBands prism={prism} />
          ) : (
            <FloorLines prism={prism} />
          )}
        </group>
      ))}
      {blocks.map((block, i) => (
        <SiteBlockView
          key={i}
          block={block}
          index={i}
          activeDragRef={activeDragRef}
          selected={i === selectedBlock}
          presentation={presentation}
          onSelect={() => onSelectBlock(i)}
          onMove={(position) => onMoveBlock(i, position)}
        />
      ))}

      <OrbitControls makeDefault target={target} />
    </Canvas>
  )
}
