# CLAUDE.md — Sitewise

This file is loaded on every session. It defines how Sitewise must be built.
The full "what" lives in `docs/sitewise-prd.md`. This file is the "how", the
invariants, and the definition of done. When they conflict, ask — don't guess.

---

## What Sitewise is (one paragraph)

Sitewise turns "I have a plot and an idea" into an accurate, editable 3D
building concept plus a structured brief, in under a minute, that an architect
can start from instead of throwing away. It is a **deterministic building
engine with an AI-powered presentation layer** — NOT an AI image generator.
Accuracy is the product; visual realism is only the presentation.

---

## THE ONE RULE (never violate)

**Geometry is deterministic. Parameters in, exact geometry out.**

- Nothing produced by an AI model may create or modify geometry, coordinates,
  dimensions, or the parameter model.
- The prompt layer may ONLY emit values that validate against the zod schema.
  It never emits meshes, coordinates, or shapes.
- The render layer may ONLY change appearance. It never touches geometry.
- Same parameters => byte-identical geometry, always.

If a proposed change would let a model invent or alter geometry, **reject it and
say so.** This rule is the entire moat. There is no exception worth making.

---

## Architecture

```
src/
  schema/     zod schema — the single source of truth. Plot, Building, SiteBlock[].
  engine/     PURE functions: params -> geometry + metrics.
              NO react, NO three, NO side effects. Fully unit-testable.
  scene/      three.js / r3f rendering of engine output. Reads engine, never owns geometry.
  ui/         controls, template gallery, guided taps, prompt box, simple/pro toggle.
  prompt/     natural language -> validated parameter patch (schema-only output).
  brief/      structured brief generation from the project.
  render/     presentation layer: control-image build + provider adapters.
docs/         PRD, user journey, rendering & pricing architecture.
```

Data flows **one direction**: `schema -> engine -> {scene, brief, render}`.
Nothing downstream writes geometry back up. UI edits parameters; the engine
recomputes.

---

## Invariants (enforce in every review)

1. `src/engine/` imports nothing from `three`, `react`, or any renderer.
2. The engine is a pure function of the parameter object.
3. Simple mode and Pro mode are the SAME model and file — progressive
   disclosure of controls only. Never fork into two products or two engines.
4. The prompt layer's output is validated by zod before anything uses it.
   Invalid or out-of-schema output is rejected, never coerced into geometry.
5. AI renders are geometry-locked: providers are conditioned on a control image
   derived from the exact model (depth/normal/segmentation), never prompted from
   text alone. Providers sit behind adapters and are interchangeable.
6. The architect handoff carries the **deterministic model + brief**, never the
   AI render image.
7. Plot geometry is exact — from edge lengths (document the parallel-sides
   assumption for 4-edge input) or explicit vertices. Never approximated.

---

## Dependencies — use these, don't reinvent

**Borrow (undifferentiated infrastructure):**
- `three`, `@react-three/fiber`, `@react-three/drei` — scene, OrbitControls,
  TransformControls (site-block gizmos), labels.
- `@turf/turf` — coordinate-agnostic polygon MEASUREMENT only (centroid,
  point-in-polygon). Turf's area/buffer/distance are geodesic (they read
  coordinates as lon/lat), so they must never be used on plot-local metre
  coordinates — planar areas are computed in-engine (shoelace, in
  `src/engine/geometry.ts`). Turf measures; it does not decide building
  shapes.
- `suncalc` — solar position. Never hand-roll solar math.
- `web-ifc` — IFC/BIM export. Never hand-roll IFC.
- `maplibre-gl` — satellite basemap + plot drawing (context only, never used to
  measure).
- `zod` — schema validation. The prompt layer MUST validate through it.

**Build and own (the differentiators) — no library decides these:**
- the parameter schema
- the deterministic geometry engine
- typology templates + the sub-minute fast door
- the prompt -> parameters layer
- the structured brief + handoff

Before using a borrowed library's API, read its real source/examples in
`~/reference/` if present. Do not rely on memory for `web-ifc` or drei APIs —
they change and are easy to hallucinate.

---

## Definition of DONE

A task is complete ONLY when all of the following hold:

- It meets the task's stated acceptance criteria.
- `npm test` passes.
- `tsc -b` is clean (strict mode is on; the root tsconfig is an empty solution
  file, so a bare `tsc --noEmit` verifies nothing).
- `src/engine/` imports nothing from three or react.
- Every new engine function has a test asserting **exact** values (compute the
  expected numbers by hand first, then implement until they match).
- The diff has been reviewed.

If any is unmet, the task is NOT done. Do not report completion.

---

## How to work here

- **One increment per session.** Finish it, commit, stop. Don't batch unrelated
  work.
- **Plan before code** for anything structural: propose the approach, wait for
  review, then implement.
- **Write engine tests first**, with hand-computed expected values. The engine
  is the trust primitive; untested engine code is not trustworthy.
- **Commit after every working step** with a clear message.
- **Push back on scope.** The enemy is over-building, not difficulty. If a task
  is vague, ask for acceptance criteria rather than guessing at intent.
- **Prefer the smallest change that satisfies the criteria.** No speculative
  abstractions.

---

## Copy / UX rules

- Never use the words "compliant" or "code-compliant" in UI or copy. Planning
  guidance is non-binding guidance to check with a professional — never
  certification.
- Time-to-first-building must stay under 60 seconds by any input door
  (template, taps, prompt). Treat regressions to this as bugs.
- Free usage must never trigger a paid render-provider API call. Real-time
  preview (local PBR) is free; AI photoreal render is the paid deliverable.
- Plain language in Simple mode. Architectural vocabulary lives only in Pro mode.

---

## Non-goals (do not build)

- Structural / MEP engineering (loads, beams, plumbing, electrical).
- Code-compliance or permit-approval checking.
- Construction-ready or permit drawings.
- Facade / interior detailing beyond presentation-mode finishes.
- Anything that positions Sitewise as a Revit/ArchiCAD/Snaptrude replacement.
  Sitewise sits one step earlier and feeds those tools.

---

## The bar every decision is measured against

> When an architect opens the output — do they build on it, or delete it?
> And: did the user finally SEE the building they'd been imagining, accurately,
> on their own land?

Maximize the first; honestly deliver the second. Determinism is what makes both
possible — protect it above convenience, features, and speed.
