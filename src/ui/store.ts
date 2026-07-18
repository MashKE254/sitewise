import { create } from 'zustand'
import {
  defaultProject,
  projectSchema,
  type Plot,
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
 * Every update passes two gates before it is committed:
 *   1. zod schema validation (out-of-schema values are rejected), then
 *   2. the engine's plot resolution (schema-valid edge sets can still be
 *      geometrically impossible — e.g. one edge longer than the rest
 *      combined).
 * A rejected edit NEVER touches the project: the last valid plot and
 * building stand, the scene keeps rendering them, and `editError` carries
 * the reason to show the user. A successful edit clears it.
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
  /** Why the last edit was rejected (schema or engine), or null. */
  editError: string | null
  loadTemplate: (typology: Typology) => void
  setMode: (mode: Mode) => void
  setViewMode: (viewMode: ViewMode) => void
  setSunDate: (sunDate: string) => void
  setSunTime: (sunTime: number) => void
  /** Apply an edit to the current project; committed only if both gates pass. */
  updateProject: (edit: (current: Project) => Project) => void
  // ------------------------------------------------------- plot editing
  setPlotEdge: (index: number, length: number) => void
  /** Append an edge (reusing the last edge's length) — 4-gon → 5-gon etc. */
  addPlotEdge: () => void
  removePlotEdge: (index: number) => void
  setPlotVertex: (index: number, patch: { x?: number; y?: number }) => void
  /** Insert a vertex at the midpoint of the closing edge (shape unchanged). */
  addPlotVertex: () => void
  removePlotVertex: (index: number) => void
  setPlotRotation: (rotationDeg: number) => void
  /**
   * Switch the plot input kind. To vertices: the engine's resolved polygon
   * becomes the vertex list (rotation baked in — exact, lossless). To
   * edges: the walked edge lengths are kept and the polygon is RE-RESOLVED
   * under the engine's per-edge-count assumptions, which can change its
   * shape — vertices are the richer form.
   */
  convertPlot: (kind: Plot['kind']) => void
  // ------------------------------------------------------- site blocks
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
 * describe a rectangle outside the plot boundary — including after a PLOT
 * edit, because updateProject re-clamps every block against the new
 * boundary before committing.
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

export const useSitewiseStore = create<SitewiseState>((set, get) => {
  /** Edit only the plot, leaving the rest of the project untouched. */
  const editPlot = (edit: (plot: Plot) => Plot): void =>
    get().updateProject((p) => ({ ...p, plot: edit(p.plot) }))

  return {
    project: null,
    mode: 'simple',
    viewMode: 'massing',
    sunDate: localToday(),
    sunTime: 10,
    selectedBlock: null,
    editError: null,
    loadTemplate: (typology) =>
      set({ project: defaultProject(typology), selectedBlock: null, editError: null }),
    setMode: (mode) => set({ mode }),
    setViewMode: (viewMode) => set({ viewMode }),
    setSunDate: (sunDate) => set({ sunDate }),
    setSunTime: (sunTime) => set({ sunTime }),
    updateProject: (edit) => {
      const current = get().project
      if (current === null) return
      const parsed = projectSchema.safeParse(edit(current))
      if (!parsed.success) {
        const issue = parsed.error.issues[0]
        set({ editError: issue ? issue.message : 'Invalid value.' })
        return
      }
      try {
        // Engine gate: throws when a schema-valid edge set cannot form a
        // polygon. Nothing is committed on failure — the last valid plot
        // stays on screen.
        plotPolygon(parsed.data.plot)
      } catch (error) {
        set({ editError: error instanceof Error ? error.message : String(error) })
        return
      }
      set({ project: clampSiteBlocks(parsed.data), editError: null })
    },
    // ------------------------------------------------------- plot editing
    setPlotEdge: (index, length) =>
      editPlot((plot) =>
        plot.kind === 'edges'
          ? {
              ...plot,
              edgeLengths: plot.edgeLengths.map((L, i) => (i === index ? length : L)),
            }
          : plot,
      ),
    addPlotEdge: () =>
      editPlot((plot) =>
        plot.kind === 'edges'
          ? {
              ...plot,
              edgeLengths: [
                ...plot.edgeLengths,
                plot.edgeLengths[plot.edgeLengths.length - 1],
              ],
            }
          : plot,
      ),
    removePlotEdge: (index) =>
      editPlot((plot) =>
        plot.kind === 'edges'
          ? { ...plot, edgeLengths: plot.edgeLengths.filter((_, i) => i !== index) }
          : plot,
      ),
    setPlotVertex: (index, patch) =>
      editPlot((plot) =>
        plot.kind === 'vertices'
          ? {
              ...plot,
              vertices: plot.vertices.map((v, i) =>
                i === index ? { x: patch.x ?? v.x, y: patch.y ?? v.y } : v,
              ),
            }
          : plot,
      ),
    addPlotVertex: () =>
      editPlot((plot) => {
        if (plot.kind !== 'vertices') return plot
        const first = plot.vertices[0]
        const last = plot.vertices[plot.vertices.length - 1]
        return {
          ...plot,
          vertices: [
            ...plot.vertices,
            { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2 },
          ],
        }
      }),
    removePlotVertex: (index) =>
      editPlot((plot) =>
        plot.kind === 'vertices'
          ? { ...plot, vertices: plot.vertices.filter((_, i) => i !== index) }
          : plot,
      ),
    setPlotRotation: (rotationDeg) => editPlot((plot) => ({ ...plot, rotationDeg })),
    convertPlot: (kind) =>
      editPlot((plot) => {
        if (plot.kind === kind) return plot
        // Both directions read the resolved polygon — rotation bakes in.
        const polygon = plotPolygon(plot)
        if (kind === 'vertices') {
          return { kind, name: plot.name, vertices: polygon, rotationDeg: 0 }
        }
        const edgeLengths = polygon.map((p, i) => {
          const q = polygon[(i + 1) % polygon.length]
          return Math.hypot(q.x - p.x, q.y - p.y)
        })
        return { kind, name: plot.name, edgeLengths, rotationDeg: 0 }
      }),
    // ------------------------------------------------------- site blocks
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
        return {
          ...p,
          siteBlocks: [...p.siteBlocks, { type, label, position, width, depth }],
        }
      })
      if (get().project?.siteBlocks.length === count + 1) {
        set({ selectedBlock: count })
      }
    },
    moveBlock: (index, position) =>
      get().updateProject((p) => ({
        ...p,
        siteBlocks: p.siteBlocks.map((b, i) => (i === index ? { ...b, position } : b)),
      })),
    resizeBlock: (index, size) =>
      get().updateProject((p) => ({
        ...p,
        siteBlocks: p.siteBlocks.map((b, i) => (i === index ? { ...b, ...size } : b)),
      })),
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
  }
})
