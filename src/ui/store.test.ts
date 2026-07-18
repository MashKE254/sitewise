import { beforeEach, describe, expect, it } from 'vitest'
import { useSitewiseStore } from './store.ts'

/**
 * Block actions (FR-19, FR-20) against the house template's 30 × 20 m plot:
 * polygon (0,0)-(30,0)-(30,20)-(0,20). An 8 × 4 pool's centre must stay
 * within x ∈ [4, 26], y ∈ [2, 18]; a new block spawns on the front edge
 * (y = its half depth) at x = the widths of existing blocks + 1 m gaps
 * + its own half width. All expected values below are hand-computed from
 * those rules.
 */

const state = () => useSitewiseStore.getState()
const blocks = () => state().project!.siteBlocks

beforeEach(() => {
  useSitewiseStore.setState({ project: null, mode: 'simple', selectedBlock: null })
  state().loadTemplate('house')
  state().addBlock('pool')
})

describe('addBlock', () => {
  it('adds the catalog default at the plot front-left and selects it', () => {
    expect(blocks()).toEqual([
      {
        type: 'pool',
        label: 'Swimming pool',
        position: { x: 4, y: 2 },
        width: 8,
        depth: 4,
      },
    ])
    expect(state().selectedBlock).toBe(0)
  })

  it('marches successive spawns along the front edge without overlap', () => {
    state().addBlock('garden') // 10 × 8, run = 8 + 1 → x = 9 + 5
    state().addBlock('playground') // 15 × 10, run = 9 + 11 → x = 27.5, clamped
    expect(blocks().map((b) => b.position)).toEqual([
      { x: 4, y: 2 },
      { x: 14, y: 4 },
      { x: 22.5, y: 5 }, // clamped from 27.5: max x for width 15 is 22.5
    ])
  })

  it('does nothing without a project', () => {
    useSitewiseStore.setState({ project: null, selectedBlock: null })
    state().addBlock('garden')
    expect(state().project).toBeNull()
    expect(state().selectedBlock).toBeNull()
  })
})

describe('moveBlock — stored position is the engine clamp', () => {
  it('keeps an in-plot position exactly', () => {
    state().moveBlock(0, { x: 10, y: 8 })
    expect(blocks()[0].position).toEqual({ x: 10, y: 8 })
  })

  it('clamps a drag past the right edge to x = 26', () => {
    state().moveBlock(0, { x: 100, y: 10 })
    expect(blocks()[0].position).toEqual({ x: 26, y: 10 })
  })

  it('clamps a drag past the front-left corner to (4, 2)', () => {
    state().moveBlock(0, { x: -5, y: -5 })
    expect(blocks()[0].position).toEqual({ x: 4, y: 2 })
  })
})

describe('resizeBlock', () => {
  it('stores the engine-clamped size and recentres', () => {
    state().resizeBlock(0, { width: 60 })
    expect(blocks()[0].width).toBe(30)
    expect(blocks()[0].depth).toBe(4)
    // Width 30 on a 30 m plot forces x to 15; y keeps the spawn value.
    expect(blocks()[0].position).toEqual({ x: 15, y: 2 })
  })

  it('rejects a non-positive size; previous state stands', () => {
    state().resizeBlock(0, { width: 0 })
    expect(blocks()[0].width).toBe(8)
  })
})

describe('removeBlock and selection', () => {
  it('shifts the selection when an earlier block is removed', () => {
    state().addBlock('garden')
    expect(state().selectedBlock).toBe(1)
    state().removeBlock(0)
    expect(blocks().map((b) => b.type)).toEqual(['garden'])
    expect(state().selectedBlock).toBe(0)
  })

  it('clears the selection when the selected block is removed', () => {
    state().removeBlock(0)
    expect(blocks()).toEqual([])
    expect(state().selectedBlock).toBeNull()
  })

  it('keeps the selection when a later block is removed', () => {
    state().addBlock('garden')
    state().selectBlock(0)
    state().removeBlock(1)
    expect(state().selectedBlock).toBe(0)
  })
})

describe('presentation state (FR-23, FR-25)', () => {
  it('is view state only: toggling and sun edits leave the project object untouched', () => {
    useSitewiseStore.setState({ viewMode: 'massing' })
    const before = state().project
    state().setViewMode('presentation')
    state().setSunDate('2026-06-21')
    state().setSunTime(15.5)
    expect(state().viewMode).toBe('presentation')
    expect(state().sunDate).toBe('2026-06-21')
    expect(state().sunTime).toBe(15.5)
    // Same reference — presentation cannot have altered any parameter.
    expect(state().project).toBe(before)
    state().setViewMode('massing')
    expect(state().project).toBe(before)
  })
})

describe('loadTemplate', () => {
  it('clears blocks and selection', () => {
    state().loadTemplate('shop')
    expect(blocks()).toEqual([])
    expect(state().selectedBlock).toBeNull()
  })
})

describe('plot editing — validated, non-destructive', () => {
  const plot = () => state().project!.plot

  it('setPlotEdge commits a valid change and clears the error', () => {
    // [40,20,30,20] resolves as a trapezoid (e=10, xL=5, h=√375).
    state().setPlotEdge(0, 40)
    expect(plot()).toMatchObject({ kind: 'edges', edgeLengths: [40, 20, 30, 20] })
    expect(state().editError).toBeNull()
  })

  it('holds the last valid plot and surfaces the engine error for an impossible edge set', () => {
    state().setPlotEdge(1, 1) // [30,1,30,20]: equal front/back need equal sides
    expect(plot()).toMatchObject({ edgeLengths: [30, 20, 30, 20] })
    expect(state().editError).toMatch(/cannot close/)
    // Scene input is untouched — the project still resolves.
    expect(blocks()).toHaveLength(1)
  })

  it('surfaces schema rejections the same way (negative length)', () => {
    state().setPlotEdge(0, -5)
    expect(plot()).toMatchObject({ edgeLengths: [30, 20, 30, 20] })
    expect(state().editError).toBeTruthy()
    // The next valid edit clears the error.
    state().setPlotEdge(0, 35)
    expect(state().editError).toBeNull()
  })

  it('addPlotEdge appends a 5th edge (reusing the last) and resolves cyclically', () => {
    state().addPlotEdge()
    expect(plot()).toMatchObject({ edgeLengths: [30, 20, 30, 20, 20] })
    expect(state().editError).toBeNull()
  })

  it('removePlotEdge down to a triangle works; below 3 is rejected by schema', () => {
    state().removePlotEdge(3) // [30,20,30] — a valid triangle
    expect(plot()).toMatchObject({ edgeLengths: [30, 20, 30] })
    state().removePlotEdge(2)
    expect(plot()).toMatchObject({ edgeLengths: [30, 20, 30] })
    expect(state().editError).toBeTruthy()
  })

  it('setPlotRotation re-clamps blocks against the rotated boundary', () => {
    // Pool spawned at (4,2). Rotating the 30×20 plot 90° about (15,10)
    // moves the boundary to x ∈ [5,25], y ∈ [−5,25]; the pool centre must
    // move to x ≥ 5 + 4 = 9 (its y, 2, is already inside).
    state().setPlotRotation(90)
    expect(blocks()[0].position.x).toBeCloseTo(9, 9)
    expect(blocks()[0].position.y).toBeCloseTo(2, 9)
  })

  it('convertPlot to vertices bakes the exact resolved polygon in', () => {
    state().convertPlot('vertices')
    const p = plot()
    expect(p.kind).toBe('vertices')
    if (p.kind === 'vertices') {
      expect(p.vertices).toEqual([
        { x: 0, y: 0 },
        { x: 30, y: 0 },
        { x: 30, y: 20 },
        { x: 0, y: 20 },
      ])
      expect(p.rotationDeg).toBe(0)
    }
  })

  it('vertex editing: set, add (closing-edge midpoint), remove', () => {
    state().convertPlot('vertices')
    state().setPlotVertex(2, { x: 35, y: 25 })
    let p = plot()
    if (p.kind === 'vertices') expect(p.vertices[2]).toEqual({ x: 35, y: 25 })
    state().addPlotVertex() // midpoint of (0,20)→(0,0) is (0,10)
    p = plot()
    if (p.kind === 'vertices') {
      expect(p.vertices).toHaveLength(5)
      expect(p.vertices[4]).toEqual({ x: 0, y: 10 })
    }
    state().removePlotVertex(4)
    p = plot()
    if (p.kind === 'vertices') expect(p.vertices).toHaveLength(4)
  })

  it('convertPlot to edges keeps the walked lengths', () => {
    state().convertPlot('vertices')
    state().convertPlot('edges')
    expect(plot()).toMatchObject({ kind: 'edges', edgeLengths: [30, 20, 30, 20] })
  })
})
