import { describe, expect, it } from 'vitest'
import type { Building, Plot, Project } from '../schema/project.ts'
import { defaultProject } from '../schema/project.ts'
import { metrics } from './metrics.ts'

const plot30x20: Plot = {
  kind: 'edges',
  name: 'p',
  edgeLengths: [30, 20, 30, 20],
  rotationDeg: 0,
}

const building = (over: Partial<Building>): Building => ({
  typology: 'house',
  form: 'bar',
  floors: 1,
  floorHeight: 3,
  footprint: { width: 12, depth: 8 },
  wingDepths: [8],
  rotationDeg: 0,
  offset: { x: 0, y: 0 },
  setback: 0,
  roof: { type: 'flat', pitchDeg: 30 },
  ...over,
})

describe('metrics (FR-9)', () => {
  it('house default: site 600, footprint 96, GFA 192, coverage 16%', () => {
    // 30×20 plot = 600; 12×8 bar = 96; ×2 floors = 192; 9600/600 = 16.
    expect(metrics(defaultProject('house'))).toEqual({
      siteArea: 600,
      footprint: 96,
      grossFloorArea: 192,
      coveragePercent: 16,
    })
  })

  it('school default: site 4800, footprint 549, GFA 549, coverage 11.4375%', () => {
    // 80×60 = 4800; L = 40×9 + 9×21 = 549; 1 floor; 54900/4800 = 11.4375.
    expect(metrics(defaultProject('school'))).toEqual({
      siteArea: 4800,
      footprint: 549,
      grossFloorArea: 549,
      coveragePercent: 11.4375,
    })
  })

  it('apartment default: site 1200, footprint 300, GFA 1200, coverage 25%', () => {
    // 40×30 = 1200; 20×15 point = 300; ×4 floors = 1200; 30000/1200 = 25.
    expect(metrics(defaultProject('apartment'))).toEqual({
      siteArea: 1200,
      footprint: 300,
      grossFloorArea: 1200,
      coveragePercent: 25,
    })
  })

  it('counts only the courtyard ring, never the void', () => {
    // Site 30×20 = 600. Wings 30×3 + 30×6 + 4×11 + 5×11 = 369.
    // 2 floors → GFA 738; coverage 36900/600 = 61.5.
    const project: Project = {
      plot: plot30x20,
      building: building({
        form: 'courtyard',
        floors: 2,
        footprint: { width: 30, depth: 20 },
        wingDepths: [3, 4, 5, 6],
      }),
      siteBlocks: [],
    }
    expect(metrics(project)).toEqual({
      siteArea: 600,
      footprint: 369,
      grossFloorArea: 738,
      coveragePercent: 61.5,
    })
  })

  it('stepped: footprint is the ground terrace only, GFA sums every terrace', () => {
    // 20×12, step 4, 3 floors: plates 240 + 160 + 80 = 480 GFA;
    // footprint 240; coverage 24000/600 = 40.
    const project: Project = {
      plot: plot30x20,
      building: building({
        form: 'stepped',
        floors: 3,
        footprint: { width: 20, depth: 12 },
        wingDepths: [4],
      }),
      siteBlocks: [],
    }
    expect(metrics(project)).toEqual({
      siteArea: 600,
      footprint: 240,
      grossFloorArea: 480,
      coveragePercent: 40,
    })
  })

  it('splitLevel: both masses count in footprint, each at its own storey count', () => {
    // 20×10 split at 8: left 80 m² × 4 + right 120 m² × 2 = 560 GFA;
    // footprint 200; coverage 20000/600.
    const project: Project = {
      plot: plot30x20,
      building: building({
        form: 'splitLevel',
        floors: 4,
        footprint: { width: 20, depth: 10 },
        wingDepths: [8],
      }),
      siteBlocks: [],
    }
    expect(metrics(project)).toEqual({
      siteArea: 600,
      footprint: 200,
      grossFloorArea: 560,
      coveragePercent: 200 / 6,
    })
  })

  it('measures a trapezoid site exactly: edges [58,40,10,40] → (58+10)/2 × 32 = 1088', () => {
    const project: Project = {
      ...defaultProject('house'),
      plot: { kind: 'edges', name: 'p', edgeLengths: [58, 40, 10, 40], rotationDeg: 0 },
    }
    const m = metrics(project)
    expect(m.siteArea).toBe(1088)
    expect(m.footprint).toBe(96)
    expect(m.grossFloorArea).toBe(192)
    expect(m.coveragePercent).toBe(9600 / 1088)
  })

  it('is unchanged by plot or building rotation (areas are rotation-invariant)', () => {
    const project: Project = {
      plot: { ...plot30x20, rotationDeg: 37 },
      building: building({ floors: 2, rotationDeg: -20 }),
      siteBlocks: [],
    }
    const m = metrics(project)
    expect(m.siteArea).toBeCloseTo(600, 9)
    expect(m.footprint).toBeCloseTo(96, 9)
    expect(m.grossFloorArea).toBeCloseTo(192, 9)
  })
})
