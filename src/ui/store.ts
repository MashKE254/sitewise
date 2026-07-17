import { create } from 'zustand'
import {
  defaultProject,
  projectSchema,
  type Project,
  type Typology,
} from '../schema/project.ts'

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

interface SitewiseState {
  /** Null until a template is chosen — the gallery is the fast door. */
  project: Project | null
  mode: Mode
  loadTemplate: (typology: Typology) => void
  setMode: (mode: Mode) => void
  /** Apply an edit to the current project; committed only if schema-valid. */
  updateProject: (edit: (current: Project) => Project) => void
}

export const useSitewiseStore = create<SitewiseState>((set, get) => ({
  project: null,
  mode: 'simple',
  loadTemplate: (typology) => set({ project: defaultProject(typology) }),
  setMode: (mode) => set({ mode }),
  updateProject: (edit) => {
    const current = get().project
    if (current === null) return
    const parsed = projectSchema.safeParse(edit(current))
    if (parsed.success) set({ project: parsed.data })
  },
}))
