import { useMemo } from 'react'
import type { Project } from '../schema/project.ts'
import { metrics } from '../engine/index.ts'

/**
 * Live metrics readout (FR-22) as a plain DOM overlay pinned to the
 * viewport. Deliberately NOT a drei <Html> inside the Canvas: fullscreen
 * Html anchors to a projected world point, which put the panel off-screen
 * for most cameras and viewports.
 */

const formatArea = (v: number): string =>
  `${v.toLocaleString(undefined, { maximumFractionDigits: 1 })} m²`

export function MetricsOverlay({ project }: { project: Project }) {
  const m = useMemo(() => metrics(project), [project])
  const rows: [string, string][] = [
    ['Site area', formatArea(m.siteArea)],
    ['Footprint', formatArea(m.footprint)],
    ['Gross floor area', formatArea(m.grossFloorArea)],
    [
      'Coverage',
      `${m.coveragePercent.toLocaleString(undefined, { maximumFractionDigits: 1 })} %`,
    ],
  ]
  return (
    <div className="metrics-overlay">
      {rows.map(([label, value]) => (
        <div key={label}>
          <span>{label}</span>
          <span>{value}</span>
        </div>
      ))}
    </div>
  )
}
