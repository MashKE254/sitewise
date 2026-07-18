import { beforeEach, describe, expect, it } from 'vitest'
import { useSitewiseStore } from './store.ts'

/**
 * Block actions (FR-19, FR-20) against the house template's 30 × 20 m plot:
 * polygon (0,0)-(30,0)-(30,20)-(0,20), centroid (15,10). An 8 × 4 pool's
 * centre must stay within x ∈ [4, 26], y ∈ [2, 18] — all expected values
 * below are hand-computed from those bounds.
 */

const state = () => useSitewiseStore.getState()
const blocks = () => state().project!.siteBlocks

beforeEach(() => {
  useSitewiseStore.setState({ project: null, mode: 'simple', selectedBlock: null })
  state().loadTemplate('house')
  state().addBlock('pool')
})

describe('addBlock', () => {
  it('adds the catalog default at the plot centroid and selects it', () => {
    expect(blocks()).toEqual([
      {
        type: 'pool',
        label: 'Swimming pool',
        position: { x: 15, y: 10 },
        width: 8,
        depth: 4,
      },
    ])
    expect(state().selectedBlock).toBe(0)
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
    expect(blocks()[0].position).toEqual({ x: 15, y: 10 })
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

describe('loadTemplate', () => {
  it('clears blocks and selection', () => {
    state().loadTemplate('shop')
    expect(blocks()).toEqual([])
    expect(state().selectedBlock).toBeNull()
  })
})
