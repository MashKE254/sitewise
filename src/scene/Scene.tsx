import { useMemo, useRef, type CSSProperties, type RefObject } from 'react'
import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { DragControls, Html, Line, OrbitControls } from '@react-three/drei'
import type { Project, SiteBlockType } from '../schema/project.ts'
import {
  buildingMasses,
  metrics,
  plotPolygon,
  siteBlockShapes,
  type Metrics,
  type Prism,
  type SiteBlockShape,
  type Vec2,
} from '../engine/index.ts'

/**
 * Massing-mode scene (FR-22): matte volumes with floor lines, plot outline,
 * labelled site blocks, live dimension labels, and orbit/pan/zoom.
 *
 * This layer READS engine output and renders it — it never computes or owns
 * geometry. The only arithmetic here is presentational: mapping plan
 * coordinates into world space, midpoints for labels, and camera framing.
 */

/**
 * Engine plan coordinates (x right, y front-to-back) to three.js world
 * (ground on XZ, +y up): the plot front lies at z = 0 facing the default
 * camera, the back recedes to -z.
 */
function toWorld(v: Vec2, height = 0): [number, number, number] {
  return [v.x, height, -v.y]
}

function planShape(outer: Vec2[], holes: Vec2[][] = []): THREE.Shape {
  const shape = new THREE.Shape(outer.map((v) => new THREE.Vector2(v.x, v.y)))
  for (const hole of holes) {
    shape.holes.push(new THREE.Path(hole.map((v) => new THREE.Vector2(v.x, v.y))))
  }
  return shape
}

function closedRing(ring: Vec2[], height: number): [number, number, number][] {
  return [...ring, ring[0]].map((v) => toWorld(v, height))
}

const formatNumber = (v: number): string =>
  v.toLocaleString(undefined, { maximumFractionDigits: 2 })

const formatMetres = (v: number): string => `${formatNumber(v)} m`

const formatArea = (v: number): string =>
  `${v.toLocaleString(undefined, { maximumFractionDigits: 1 })} m²`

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

function BuildingMass({ prism }: { prism: Prism }) {
  const shape = useMemo(
    () => planShape(prism.footprint, prism.holes),
    [prism],
  )
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <extrudeGeometry args={[shape, { depth: prism.height, bevelEnabled: false }]} />
      <meshStandardMaterial color="#dcd8d0" roughness={1} metalness={0} />
    </mesh>
  )
}

/** Horizontal outlines at each intermediate floor level up the mass. */
function FloorLines({ prism, floorHeight }: { prism: Prism; floorHeight: number }) {
  const rings = [prism.footprint, ...prism.holes]
  const levels: number[] = []
  for (let h = floorHeight; h < prism.height - 1e-9; h += floorHeight) {
    levels.push(h)
  }
  return (
    <>
      {levels.map((h, i) =>
        rings.map((ring, j) => (
          <Line
            key={`${i}-${j}`}
            points={closedRing(ring, h)}
            color="#8a867e"
            lineWidth={1}
          />
        )),
      )}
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
  onSelect: () => void
  /** Requested new centre in plan metres; the store/engine clamp it. */
  onMove: (position: Vec2) => void
}

function SiteBlockView({
  block,
  index,
  activeDragRef,
  selected,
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
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02 + lift, 0]}>
          <shapeGeometry args={[shape]} />
          <meshStandardMaterial
            color={BLOCK_COLORS[block.type]}
            roughness={1}
            metalness={0}
          />
        </mesh>
        <Line
          points={closedRing(block.polygon, 0.04 + lift)}
          color={selected ? '#2563eb' : '#55524c'}
          lineWidth={selected ? 2 : 1}
        />
        {/* pointerEvents none on the wrapper too: the label sits exactly
            where the block is grabbed, and must not swallow the drag. */}
        <Html
          position={toWorld(block.position, 0.1)}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div style={labelStyle}>
            {block.label} · {formatNumber(block.width)} × {formatNumber(block.depth)} m
          </div>
        </Html>
      </DragControls>
    </group>
  )
}

function MetricsPanel({ m }: { m: Metrics }) {
  const rows: [string, string][] = [
    ['Site area', formatArea(m.siteArea)],
    ['Footprint', formatArea(m.footprint)],
    ['Gross floor area', formatArea(m.grossFloorArea)],
    ['Coverage', `${m.coveragePercent.toLocaleString(undefined, { maximumFractionDigits: 1 })} %`],
  ]
  return (
    <Html fullscreen style={{ pointerEvents: 'none' }} zIndexRange={[20, 0]}>
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          background: 'rgba(255, 255, 255, 0.9)',
          border: '1px solid rgba(0, 0, 0, 0.15)',
          borderRadius: 6,
          padding: '10px 14px',
          font: '13px/1.6 system-ui, sans-serif',
          color: '#2b2b33',
        }}
      >
        {rows.map(([label, value]) => (
          <div key={label} style={{ display: 'flex', gap: 16, justifyContent: 'space-between' }}>
            <span style={{ color: '#6b6b74' }}>{label}</span>
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</span>
          </div>
        ))}
      </div>
    </Html>
  )
}

export interface SceneProps {
  project: Project
  selectedBlock: number | null
  onSelectBlock: (index: number | null) => void
  onMoveBlock: (index: number, position: Vec2) => void
}

export function Scene({ project, selectedBlock, onSelectBlock, onMoveBlock }: SceneProps) {
  const activeDragRef = useRef<number | null>(null)
  const polygon = useMemo(() => plotPolygon(project.plot), [project.plot])
  const masses = useMemo(
    () => buildingMasses(project.plot, project.building),
    [project.plot, project.building],
  )
  const blocks = useMemo(
    () => siteBlockShapes(project.plot, project.siteBlocks),
    [project.plot, project.siteBlocks],
  )
  const projectMetrics = useMemo(() => metrics(project), [project])

  // Camera framing from the plot's extent — presentation only.
  const { target, cameraPosition, size } = useMemo(() => {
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
    const extent = Math.max(maxX - minX, maxY - minY)
    return {
      target: [cx, 0, -cy] as [number, number, number],
      cameraPosition: [cx + extent * 0.5, extent * 0.7, -cy + extent] as [
        number,
        number,
        number,
      ],
      size: extent,
    }
  }, [polygon])

  return (
    <Canvas
      camera={{ position: cameraPosition, fov: 45, near: 0.1, far: size * 50 }}
      onPointerMissed={() => onSelectBlock(null)}
    >
      <color attach="background" args={['#f4f3f0']} />
      <hemisphereLight args={['#ffffff', '#b8b4ac', 1.1]} />
      <directionalLight position={[size, size * 1.5, size * 0.5]} intensity={1.2} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[target[0], -0.01, target[2]]}>
        <planeGeometry args={[size * 4, size * 4]} />
        <meshStandardMaterial color="#eae8e3" roughness={1} metalness={0} />
      </mesh>

      <PlotOutline polygon={polygon} />
      <EdgeDimensions polygon={polygon} />
      {masses.map((prism, i) => (
        <group key={i}>
          <BuildingMass prism={prism} />
          <FloorLines prism={prism} floorHeight={project.building.floorHeight} />
        </group>
      ))}
      {blocks.map((block, i) => (
        <SiteBlockView
          key={i}
          block={block}
          index={i}
          activeDragRef={activeDragRef}
          selected={i === selectedBlock}
          onSelect={() => onSelectBlock(i)}
          onMove={(position) => onMoveBlock(i, position)}
        />
      ))}
      <MetricsPanel m={projectMetrics} />

      <OrbitControls makeDefault target={target} />
    </Canvas>
  )
}
