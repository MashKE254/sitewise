# Sitewise — Core Product Requirements

**Document type:** Product Requirements (core only)
**Scope:** What Sitewise is and what it does. Excludes business model, pricing, and go-to-market.
**Status:** Living document — the source of truth for what the product must do.

---

## 1. Overview

**Sitewise is the layer where a building idea becomes buildable.**

It turns *"I have a plot and an idea"* into an accurate, editable 3D building concept — plus a structured brief — in about a minute, and does it in a way that a professional architect can start from rather than throw away.

It is not modeling software and does not try to be. It sits one step earlier than every CAD/BIM tool: the moment before anyone has committed to a design, when the real questions are *"what would this look like on my actual land, does my idea even fit, and can I show someone?"*

One line:

> See your idea, on your land, exactly as it would be — then hand it to an architect who can build it.

---

## 2. The problem

Everyone with a building idea faces the same wall. On one side are **accurate tools that demand expertise** (Revit, ArchiCAD, Snaptrude, TestFit) — you must understand architecture to use them. On the other are **easy tools that produce plausible fiction** (AI image generators) — beautiful pictures with no real geometry, no relationship to the actual plot, and nothing a professional can build on.

Nobody owns the wall itself: the handoff between a non-expert's intent and a professional's starting point. Today that handoff is broken. A person describes their idea in words and hopes the architect understands (misalignment, wasted billable hours, false starts), or hands over an AI image that's structurally nonsense (the architect starts from zero), or gives up on seeing it at all.

Sitewise is the first tool that is **both accurate and effortless** — and accuracy is precisely what makes its output survive contact with a professional.

---

## 3. Product principles

These are non-negotiable. Every requirement below serves them.

1. **Determinism is the foundation.** Geometry is computed — parameters in, exact geometry out. The building is never "generated" as a shape. The same inputs always produce the same model. This is the trust primitive: it is *why* the output is non-disposable, and it must never be compromised for convenience.

2. **Two equal outcomes, one engine.** Sitewise serves two jobs equally: **helping someone *envision* a building** (for themselves, family, or a lender) and **helping someone *build* it** (handing an accurate start to an architect). The same accurate model serves both — determinism is what makes the dream *honest*, not just the handoff trustworthy.

3. **Fast by default, precise on demand.** A meaningful result in under a minute is a core experience, not a convenience. Precision (real plot, real dimensions) is an *upgrade the user chooses*, never a gate before they see anything.

4. **One product, progressive disclosure.** Beginners and professionals use the *same engine and model*. Complexity is revealed, never forked into two products.

5. **Guidance, never certification.** Sitewise never claims a design is "compliant" or approvable. Any planning guidance is framed as non-binding guidance to check with a professional.

---

## 4. Users (context)

The same engine, entered by three kinds of people:

| User | What they need | Primary job |
|---|---|---|
| **Plot owner / layperson** | To visualize and feasibility-test an idea before hiring anyone | Envision → hand off |
| **Architecture student** | A fast, accessible tool that also rewards engaging with real numbers | Learn → export |
| **Small developer** | To evaluate multiple plots quickly and compare feasibility | Compare → export |

The layperson is the persona the core experience is optimized for.

---

## 5. What it does — the core flow

The product is one spine: **get in fast → make it real → make it yours → make it beautiful → hand it off.** Users differ only in how deep they go and where they exit.

### Move 1 — Get in fast (under 60 seconds, no measurements)
Three doors into the *same* editable model:
- **Template gallery** — tap a typology (house, school, shop, apartment); a plausible building appears instantly on a generic pad.
- **Guided taps** — plain-language questions (bedrooms, floors) with zero architectural vocabulary.
- **Prompt** — describe it in words ("two-storey house, four bedrooms, pool in back, garden in front"); the words are interpreted into parameters and the engine draws the result.

All three end at an identical editable 3D building. No sign-up required to try.

### Move 2 — Make it real (optional upgrade)
- Locate the plot on a satellite map (context only, never a measurement source).
- Enter known dimensions from whatever the user has — deed, survey, or rough estimate (rectangular, or segment-by-segment for irregular plots).
- Align the correctly-scaled outline to the imagery by nudging/rotating against visible features (cosmetic; geometry is already exact from the numbers).
- The building re-sits on the true plot. If the idea doesn't fit the land, the user sees it immediately.
- **Soft reality-check (optional):** a gentle, non-binding note on the rough buildable envelope typical for a plot this size, with a "why" explainer. Never a red/green certification.

### Move 3 — Make it yours (form + site program)
- Adjust the building: floors, floor heights, footprint, wing depths, and form (bar / L / U / courtyard / point block).
- Every change recomputes exactly and instantly, with live readouts (real metres, footprint, gross floor area, coverage %).
- **Site program blocks:** drag labelled, placeable site elements onto the plot — pool, garden, playground, assembly ground, parking, drop-off, driveway, boundary wall, planting. They snap to the plot, resize, and self-label with dimensions ("Swimming pool · 8 × 4 m"). Clean labelled shapes here — expressing intent, not decorating.
- **Regenerate:** "show me another option" produces alternate layouts to compare.
- **Simple / Pro toggle** runs throughout: Simple shows the gallery and a few controls; Pro exposes the full parameter set, precise dimensions, technical readouts, and export — *same model, same file.*

### Move 4 — Make it beautiful (presentation mode, on demand)
- A separate mode entered once the form is settled: real materials, rendered landscaping (pool as water, garden as planting), a real sky.
- **Sun and shadow study** by real date, time, and location — decision-relevant (e.g. afternoon shadow across a playground), kept live even in massing mode.
- Full camera freedom: orbit, walk-through, fly-over.
- This is the version a user shows family or a lender — deliberately separate so a concept is never mistaken for a construction document.

### Move 5 — Hand it off
- **Structured brief:** auto-generated from every input — building type, floors, rooms, site program, plot dimensions, area / coverage / GFA, reality-check notes, and the user's original words.
- **The model:** the accurate 3D massing on the real plot.
- **Paths:** send the model + brief to an architect through the platform (the conversation continues in-product), or export it for personal/downstream use.

---

## 6. The two rendering modes

| | **Massing mode (default)** | **Presentation mode (on demand)** |
|---|---|---|
| Purpose | Think fast, test form and fit | Show and persuade |
| Look | Matte volumes, floor lines, labelled blocks | Photoreal materials, landscaping, real sky |
| Site elements | Clean labelled shapes | Rendered (real pool, real garden) |
| Sun/shadow | Active (decision-relevant) | Active (with full sun-by-date/time/location) |
| Camera | Orbit / pan / zoom | Orbit / walk-through / fly-over |
| Priority | Speed and clarity | Visual fidelity |

Keeping them separate avoids two failures: rendering lag during rapid iteration, and users mistaking an early concept for something construction-ready.

---

## 7. Functional requirements

### 7.1 Parameter schema (`schema`)
- **FR-1** A single typed schema is the source of truth for every project: `Plot`, `Building`, and `SiteBlock[]`.
- **FR-2** `Plot` supports both edge-length input and explicit vertex input, for rectangular and arbitrary N-sided polygons.
- **FR-3** Each typology (house, school, shop, apartment) has sane defaults for instant generation.
- **FR-4** All inputs — including natural-language prompts — must resolve to schema-valid values or be rejected. Nothing downstream reads anything but this schema.

### 7.2 Geometry engine (`engine`)
- **FR-5** The engine is a **pure function of the parameter object**: same parameters → identical geometry, always.
- **FR-6** It resolves a plot polygon from edge lengths (documenting the parallel-sides assumption for 4-edge input) or from explicit vertices — exactly, never approximated.
- **FR-7** It produces building masses for each supported form (bar, L, U, courtyard, point).
- **FR-8** It produces site-block shapes clamped within the plot boundary.
- **FR-9** It computes metrics: site area, building footprint, gross floor area, coverage %.
- **FR-10** The engine contains **no rendering or UI code** and is independently testable; every function is covered by tests asserting exact numeric output.

### 7.3 Fast-door input (`ui`)
- **FR-11** Template gallery: selecting a typology renders an editable building with **zero further input required**.
- **FR-12** Guided taps refine the model in plain language, no architectural vocabulary.
- **FR-13** Prompt input is interpreted into a **validated parameter patch** and never produces geometry, coordinates, or meshes directly.
- **FR-14** Time-to-first-building must be **under 60 seconds** by any of the three doors.

### 7.4 Real-plot input (`map`)
- **FR-15** Satellite basemap for locating and orienting the plot; explicitly not used for measurement.
- **FR-16** Dimension entry supports rectangular and segment-by-segment irregular plots.
- **FR-17** Manual align/rotate of the scaled outline over imagery (cosmetic only).
- **FR-18** Optional soft reality-check with a plain-language "why" explainer; never a compliance claim.

### 7.5 Site program (`blocks`)
- **FR-19** A palette of labelled placeable blocks: pool, garden, playground, assembly ground, parking, drop-off, driveway, boundary wall, planting.
- **FR-20** Blocks are drag-placed, resizable, snap to the plot, auto-label with live dimensions, and are constrained inside the plot polygon.

### 7.6 Progressive disclosure
- **FR-21** Simple and Pro operate on the **same model and file**; the toggle changes only which controls and readouts are visible, never the underlying geometry.

### 7.7 Rendering (`scene`)
- **FR-22** Massing mode: real-time matte volumes with floor lines, plot outline, labelled blocks, live dimension labels, and orbit/pan/zoom.
- **FR-23** Presentation mode: PBR materials, rendered landscaping, sky, and full camera (orbit / walk-through / fly-over).
- **FR-24** Mode switching does not alter the model — only its appearance.

### 7.8 Sun / shadow
- **FR-25** Solar position computed from real date, time, and location.
- **FR-26** Shadow study available in both modes; decision-relevant, not decorative.

### 7.9 Brief & handoff (`brief`)
- **FR-27** A structured brief is auto-generated from the project state and readable by a non-expert.
- **FR-28** The model is exportable to interoperable formats (glTF / OBJ for geometry; IFC for BIM handoff) preserving levels where possible.
- **FR-29** The model + brief can be sent to an architect, with the exchange continuing inside the product.

---

## 8. Technical spine

- **Hand-built and owned (the differentiators):** the parameter schema, the deterministic geometry engine, typology templates, the prompt→parameters layer, and the structured brief. No third-party library decides building shapes.
- **Borrowed infrastructure (undifferentiated):** 3D rendering and controls (Three.js / react-three-fiber / drei), polygon math (turf.js), solar position (suncalc), BIM export (web-ifc), satellite basemap (MapLibre-class), schema validation (zod).
- **The prompt→parameters layer** interprets natural language into schema-valid parameters only, validated before use, so that language input never bypasses determinism. This is the one core subsystem requiring a model API; all geometry, rendering, and measurement run locally.

**The invariant that protects the moat:** an LLM may *interpret intent into parameters*; the deterministic engine *owns the truth*. If any change would let a model emit geometry directly, it is rejected.

---

## 9. Non-goals — what Sitewise deliberately is not

- **Not** a structural or MEP engineer (no beam sizing, load paths, plumbing/electrical routing).
- **Not** a code-compliance or permit-approval checker; envelope guidance is guidance, never certification.
- **Not** a producer of construction-ready or permit drawings.
- **Not** a facade, material-detail, or interior-design tool (beyond presentation-mode finishes).
- **Not** a replacement for Revit, ArchiCAD, or Snaptrude — it sits one step earlier and *feeds* them.
- **Not** a replacement for an architect — it makes hiring one go better.

---

## 10. Success signal

The core is working when a single question is answered yes, repeatedly:

> **When an architect opens the output — do they build on it, or delete it?**

And its sibling, for the envisioning outcome:

> **Did the person finally see the building they'd been imagining — accurately, on their own land?**

Every core decision is measured against maximising the first ratio and honestly delivering the second.

---

## 11. Core scope boundary

The falsifiable core — the part that proves the whole thesis — is: **the fast door (all three inputs), the deterministic engine, arbitrary-polygon plots, site program blocks, and the Simple/Pro model**, rendered in massing mode with live metrics and a generated brief.

Real-plot satellite input, presentation mode, sun/shadow, and BIM export are **immediate next scope**, built on the same engine, once the core experience is validated.
