import { describe, expect, it } from 'vitest'
import {
  buildingSchema,
  defaultBuilding,
  defaultProject,
  plotSchema,
  projectSchema,
  siteBlockSchema,
  typologySchema,
  type Typology,
} from './project.ts'

const typologies: Typology[] = ['house', 'school', 'shop', 'apartment']

describe('defaults (FR-3)', () => {
  it.each(typologies)('defaultProject(%s) validates and round-trips unchanged', (t) => {
    const project = defaultProject(t)
    const parsed = projectSchema.parse(project)
    expect(parsed).toEqual(project)
    expect(parsed.building.typology).toBe(t)
  })

  it.each(typologies)('defaultBuilding(%s) validates', (t) => {
    expect(buildingSchema.safeParse(defaultBuilding(t)).success).toBe(true)
  })

  it('returns fresh copies — mutating one call never affects the next', () => {
    const a = defaultBuilding('house')
    a.footprint.width = 999
    a.wingDepths[0] = 999
    expect(defaultBuilding('house').footprint.width).toBe(12)
    expect(defaultBuilding('house').wingDepths[0]).toBe(8)
  })
})

describe('plot (FR-2)', () => {
  it('accepts edge-length input', () => {
    const plot = { kind: 'edges', name: 'Deed plot', edgeLengths: [30, 20, 30, 20] }
    expect(plotSchema.safeParse(plot).success).toBe(true)
  })

  it('accepts explicit-vertex input for an irregular polygon', () => {
    const plot = {
      kind: 'vertices',
      name: 'Survey plot',
      vertices: [
        { x: 0, y: 0 },
        { x: 32, y: 0 },
        { x: 35, y: 18 },
        { x: 2, y: 22 },
        { x: -1, y: 10 },
      ],
    }
    expect(plotSchema.safeParse(plot).success).toBe(true)
  })

  it.each([
    ['fewer than 3 edges', { kind: 'edges', name: 'p', edgeLengths: [30, 20] }],
    ['a negative edge length', { kind: 'edges', name: 'p', edgeLengths: [30, -20, 30, 20] }],
    ['a zero edge length', { kind: 'edges', name: 'p', edgeLengths: [30, 0, 30, 20] }],
    ['a non-finite edge length', { kind: 'edges', name: 'p', edgeLengths: [30, Infinity, 30, 20] }],
    ['fewer than 3 vertices', { kind: 'vertices', name: 'p', vertices: [{ x: 0, y: 0 }, { x: 1, y: 0 }] }],
    ['an empty name', { kind: 'edges', name: '', edgeLengths: [30, 20, 30, 20] }],
    ['an unknown kind', { kind: 'circle', name: 'p', radius: 10 }],
    ['edges mixed with vertices keys', { kind: 'edges', name: 'p', edgeLengths: [30, 20, 30], vertices: [] }],
    ['a rotation beyond ±360°', { kind: 'edges', name: 'p', edgeLengths: [30, 20, 30, 20], rotationDeg: 400 }],
  ])('rejects %s', (_, plot) => {
    expect(plotSchema.safeParse(plot).success).toBe(false)
  })

  it('defaults rotationDeg to 0 when omitted', () => {
    const parsed = plotSchema.parse({
      kind: 'edges',
      name: 'p',
      edgeLengths: [30, 20, 30, 20],
    })
    expect(parsed.rotationDeg).toBe(0)
  })
})

describe('building', () => {
  it.each([
    ['an unknown typology', { typology: 'castle' }],
    ['an unknown form', { form: 'Z' }],
    ['zero floors', { floors: 0 }],
    ['fractional floors', { floors: 2.5 }],
    ['too many floors', { floors: 51 }],
    ['a floor height below 2 m', { floorHeight: 1.5 }],
    ['a non-finite floor height', { floorHeight: Infinity }],
    ['a negative footprint width', { footprint: { width: -12, depth: 8 } }],
    ['empty wingDepths', { wingDepths: [] }],
    ['more than 4 wingDepths', { wingDepths: [8, 8, 8, 8, 8] }],
    ['an unknown roof type', { roof: { type: 'dome', pitchDeg: 30 } }],
    ['a roof pitch above 60°', { roof: { type: 'gabled', pitchDeg: 75 } }],
    ['a per-floor height below 2 m', { floorHeights: [3, 1.5] }],
    ['a rotation beyond ±180°', { rotationDeg: 270 }],
    ['a negative setback', { setback: -1 }],
    ['an unknown offset key', { offset: { x: 0, y: 0, z: 0 } }],
  ])('rejects %s', (_, patch) => {
    const building = { ...defaultBuilding('house'), ...patch }
    expect(buildingSchema.safeParse(building).success).toBe(false)
  })

  it('accepts every new form with the default wing convention', () => {
    for (const form of ['T', 'H', 'cross', 'stepped', 'splitLevel'] as const) {
      const building = { ...defaultBuilding('house'), form }
      expect(buildingSchema.safeParse(building).success).toBe(true)
    }
  })

  it('caps floors per typology (house 4, school 8, shop 5, apartment 40)', () => {
    for (const [typology, max] of [
      ['house', 4],
      ['school', 8],
      ['shop', 5],
      ['apartment', 40],
    ] as const) {
      const at = { ...defaultBuilding(typology), floors: max }
      const over = { ...defaultBuilding(typology), floors: max + 1 }
      expect(buildingSchema.safeParse(at).success).toBe(true)
      expect(buildingSchema.safeParse(over).success).toBe(false)
    }
  })

  it('fills schema defaults for omitted placement and roof fields', () => {
    const { rotationDeg, offset, setback, roof, ...rest } = defaultBuilding('school')
    void rotationDeg
    void offset
    void setback
    void roof
    const parsed = buildingSchema.parse(rest)
    expect(parsed.rotationDeg).toBe(0)
    expect(parsed.offset).toEqual({ x: 0, y: 0 })
    expect(parsed.setback).toBe(0)
    expect(parsed.roof).toEqual({ type: 'flat', pitchDeg: 30 })
  })

  it('accepts per-floor height overrides within the 2–6 m band', () => {
    const building = { ...defaultBuilding('house'), floorHeights: [4.5, 2.8] }
    expect(buildingSchema.safeParse(building).success).toBe(true)
  })

  it('rejects unknown keys instead of stripping them (FR-4)', () => {
    const building = { ...defaultBuilding('house'), mesh: [[0, 0, 0]] }
    expect(buildingSchema.safeParse(building).success).toBe(false)
  })

  it('rejects a string where a number is expected — no coercion', () => {
    const building = { ...defaultBuilding('house'), floors: '2' }
    expect(buildingSchema.safeParse(building).success).toBe(false)
  })
})

describe('site blocks', () => {
  const pool = {
    type: 'pool',
    position: { x: 5, y: -3 },
    width: 8,
    depth: 4,
    label: 'Swimming pool',
  }

  it('accepts a valid block', () => {
    expect(siteBlockSchema.safeParse(pool).success).toBe(true)
  })

  it.each([
    ['an unknown block type', { ...pool, type: 'helipad' }],
    ['zero width', { ...pool, width: 0 }],
    ['negative depth', { ...pool, depth: -4 }],
    ['an empty label', { ...pool, label: '' }],
    ['a missing position', { type: 'pool', width: 8, depth: 4, label: 'Pool' }],
    ['an unknown key', { ...pool, coordinates: [[0, 0]] }],
  ])('rejects %s', (_, block) => {
    expect(siteBlockSchema.safeParse(block).success).toBe(false)
  })
})

describe('project (FR-1)', () => {
  it('accepts a full project with site blocks', () => {
    const project = defaultProject('house')
    project.siteBlocks.push({
      type: 'garden',
      position: { x: -8, y: 6 },
      width: 10,
      depth: 6,
      label: 'Garden',
    })
    expect(projectSchema.safeParse(project).success).toBe(true)
  })

  it('rejects a project with an extra top-level key (FR-4)', () => {
    const project = { ...defaultProject('house'), geometry: {} }
    expect(projectSchema.safeParse(project).success).toBe(false)
  })

  it('rejects a project missing a section', () => {
    const { plot, siteBlocks } = defaultProject('house')
    expect(projectSchema.safeParse({ plot, siteBlocks }).success).toBe(false)
  })
})

describe('typology enum', () => {
  it('covers exactly the four supported typologies', () => {
    expect(typologySchema.options).toEqual(['house', 'school', 'shop', 'apartment'])
  })
})
