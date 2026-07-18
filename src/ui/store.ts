import { create } from 'zustand'
import {
  defaultProject,
  projectSchema,
  type Project,
  type SiteBlockType,
  type Typology,
} from '../schema/project.ts'
import { plotPolygon, siteBlockShapes } from '../engine/index.ts'
// Deep import: the engine index does not re-export this measurement helper.
import { boundingBox } from '../engine/geometry.ts'
import { BLOCK_CATALOG } from './blockCatalog.ts'

/**
 * Central project state (FR-11, FR-21). The UI edits parameters here; the
 * scene renders from here. There is exactly ONE project object — Simple and
 * Pro are views onto it, never separate models.
 *
 * Every update is validated against the zod schema before it is committed;
 * out-of-schema values are rejected and the previous state stands, so
 * nothing invalid can ever reach the engine.
 */

export type Mode = 'simple' | 'pro'

/** Massing (Level 1) vs real-time Presentation preview (Level 2, FR-23). */
export type ViewMode = 'massing' | 'presentation'

interface SitewiseState {
  /** Null until a template is chosen — the gallery is the fast door. */
  project: Project | null
  mode: Mode
  /**
   * Presentation state lives OUTSIDE the project parameters by construction:
   * toggling view or moving the sun cannot touch geometry (FR-23).
   */
  viewMode: ViewMode
  /** Sun date, YYYY-MM-DD, interpreted in the viewer's local timezone. */
  sunDate: string
  /** Sun time of day in decimal hours (e.g. 14.5 = 14:30), local time. */
  sunTime: number
  /** Index into siteBlocks of the selected block, or null. */
  selectedBlock: number | null
  loadTemplate: (typology: Typology) => void
  setMode: (mode: Mode) => void
  setViewMode: (viewMode: ViewMode) => void
  setSunDate: (sunDate: string) => void
  setSunTime: (sunTime: number) => void
  /** Apply an edit to the current project; committed only if schema-valid. */
  updateProject: (edit: (current: Project) => Project) => void
  selectBlock: (index: number | null) => void
  /** Add a catalog block near the plot's front-left and select it (FR-19). */
  addBlock: (type: SiteBlockType) => void
  moveBlock: (index: number, position: { x: number; y: number }) => void
  resizeBlock: (index: number, size: { width?: number; depth?: number }) => void
  removeBlock: (index: number) => void
}

/**
 * Route block parameters through the engine's clamp (FR-20): what is stored
 * is exactly what siteBlockShapes resolves, so a committed block can never
 * describe a rectangle outside the plot boundary.
 */
function clampSiteBlocks(project: Project): Project {
  const shapes = siteBlockShapes(project.plot, project.siteBlocks)
  return {
    ...project,
    siteBlocks: shapes.map((shape, i) => ({
      ...project.siteBlocks[i],
      position: { x: shape.position.x, y: shape.position.y },
      width: shape.width,
      depth: shape.depth,
    })),
  }
}

/** Today in the viewer's local timezone (toISOString would give UTC). */
function localToday(): string {
  const d = new Date()
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const useSitewiseStore = create<SitewiseState>((set, get) => ({
  project: null,
  mode: 'simple',
  viewMode: 'massing',
  sunDate: localToday(),
  sunTime: 10,
  selectedBlock: null,
  loadTemplate: (typology) =>
    set({ project: defaultProject(typology), selectedBlock: null }),
  setMode: (mode) => set({ mode }),
  setViewMode: (viewMode) => set({ viewMode }),
  setSunDate: (sunDate) => set({ sunDate }),
  setSunTime: (sunTime) => set({ sunTime }),
  updateProject: (edit) => {
    const current = get().project
    if (current === null) return
    const parsed = projectSchema.safeParse(edit(current))
    if (parsed.success) set({ project: parsed.data })
  },
  selectBlock: (index) => set({ selectedBlock: index }),
  addBlock: (type) => {
    const count = get().project?.siteBlocks.length
    if (count === undefined) return
    const { label, width, depth } = BLOCK_CATALOG[type]
    get().updateProject((p) => {
      // Deterministic spawn marching along the plot's front edge — usually
      // open ground, since templates centre the building. Each new block
      // starts after the widths of those already placed (plus a 1 m gap),
      // so successive adds land on distinct, non-overlapping spots while
      // the plot has room. The engine clamp keeps every candidate inside
      // the plot regardless.
      const bbox = boundingBox(plotPolygon(p.plot))
      const run = p.siteBlocks.reduce((sum, b) => sum + b.width + 1, 0)
      const position = {
        x: bbox.minX + run + width / 2,
        y: bbox.minY + depth / 2,
      }
      return clampSiteBlocks({
        ...p,
        siteBlocks: [...p.siteBlocks, { type, label, position, width, depth }],
      })
    })
    if (get().project?.siteBlocks.length === count + 1) {
      set({ selectedBlock: count })
    }
  },
  moveBlock: (index, position) =>
    get().updateProject((p) =>
      clampSiteBlocks({
        ...p,
        siteBlocks: p.siteBlocks.map((b, i) => (i === index ? { ...b, position } : b)),
      }),
    ),
  resizeBlock: (index, size) =>
    get().updateProject((p) =>
      clampSiteBlocks({
        ...p,
        siteBlocks: p.siteBlocks.map((b, i) => (i === index ? { ...b, ...size } : b)),
      }),
    ),
  removeBlock: (index) => {
    const selected = get().selectedBlock
    get().updateProject((p) => ({
      ...p,
      siteBlocks: p.siteBlocks.filter((_, i) => i !== index),
    }))
    if (selected !== null) {
      set({
        selectedBlock:
          selected === index ? null : selected > index ? selected - 1 : selected,
      })
    }
  },
}))
