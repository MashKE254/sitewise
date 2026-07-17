import { describe, expect, it } from 'vitest'
import type { Project } from '../schema/project.ts'
import { defaultProject } from '../schema/project.ts'
import { metrics } from './metrics.ts'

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

  it('subtracts the courtyard void from footprint and GFA', () => {
    // Site 30×20 = 600. Envelope 600 minus 21×11 hole = 369.
    // 2 floors → GFA 738; coverage 36900/600 = 61.5.
    const project: Project = {
      plot: { kind: 'edges', name: 'p', edgeLengths: [30, 20, 30, 20] },
      building: {
        typology: 'house',
        form: 'courtyard',
        floors: 2,
        floorHeight: 3,
        footprint: { width: 30, depth: 20 },
        wingDepths: [3, 4, 5, 6],
      },
      siteBlocks: [],
    }
    expect(metrics(project)).toEqual({
      siteArea: 600,
      footprint: 369,
      grossFloorArea: 738,
      coveragePercent: 61.5,
    })
  })

  it('measures a trapezoid site exactly: edges [58,40,10,40] → (58+10)/2 × 32 = 1088', () => {
    const project: Project = {
      ...defaultProject('house'),
      plot: { kind: 'edges', name: 'p', edgeLengths: [58, 40, 10, 40] },
    }
    const m = metrics(project)
    expect(m.siteArea).toBe(1088)
    expect(m.footprint).toBe(96)
    expect(m.grossFloorArea).toBe(192)
    expect(m.coveragePercent).toBe(9600 / 1088)
  })
})
