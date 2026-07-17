# Sitewise — Rendering Architecture & Pricing

**Document type:** Architecture (rendering) + pricing philosophy
**Companion to:** the core PRD
**Status:** Living document.

Rendering is intentionally separated into two independent layers. The separation is the whole point: **the model is real and permanent; the beauty is generated and disposable.**

---

## Layer 1 — Deterministic Building Engine (source of truth)

The deterministic engine owns the project. It computes:

- plot geometry
- building geometry
- floor levels
- site blocks
- metrics (footprint, coverage, gross floor area)
- sun position
- camera positions

The engine is **always authoritative.** Every editable project exists only as deterministic parameters and the geometry computed from them.

**No output of any AI model may modify this geometry.** AI interprets intent into parameters (the prompt layer) and paints appearance (the presentation layer). It never owns a coordinate.

---

## Layer 2 — Presentation Layer

Presentation exists solely to *visualize* the deterministic model. It **never changes** geometry, dimensions, floor count, footprint, plot, or site layout. It only enhances appearance: materials, landscaping, lighting, weather, sky, reflections, shadows, vegetation, people, vehicles, furniture, cinematic atmosphere.

The presentation layer is **disposable.** The deterministic model is **permanent.**

---

## The honest framing of AI rendering (read this first)

One correction that governs everything below, because it collides with a promise Sitewise must keep.

Generative image models (GPT Image, Gemini/Nano Banana, and similar) are, by nature, *generative*. Handed a plain view and a text prompt, they **will** drift geometry — nudging proportions, moving windows, reshaping rooflines. A naïve "make this photoreal" render does not preserve the exact building.

Therefore Sitewise treats an AI render as a **faithful visual impression of the real model — not a pixel-exact copy of it**, and enforces that with architecture, not hope:

1. **The render is structurally locked to the deterministic model.** The provider is never prompted from text alone. It is *conditioned on a control image* derived from the exact geometry (see the interface below), so it colours **inside** the lines instead of redrawing them. This is the difference between "make me a nice house" (invents) and "photorealise *this exact form*" (constrained).

2. **The architect always works from the deterministic model and its export — never from the AI image.** The render is for the human eye (persuasion, envisioning). The geometry is for the professional (building). These must never be confused: if anyone treats the render as the buildable truth, the accuracy guarantee is gone.

So the promise, stated truthfully:

> The building is always real. The render is a faithful, geometry-locked impression of that real building — beautiful for the eye, while the exact model remains the thing that gets built.

---

## The Layer 1 → Layer 2 interface (the most important contract in the system)

What crosses the boundary between the deterministic engine and any renderer is a fixed, deterministic package. Defining it precisely is what makes both "never redesigns" and "interchangeable providers" actually true.

**The engine hands the renderer a Control Package:**

- **Control image(s)** rendered deterministically from the exact model — one or more of: depth pass, surface-normal pass, segmentation/material-ID pass, and a matte massing beauty pass. These encode the true form the provider must obey.
- **Camera** — position, target, field of view (from the engine's camera set).
- **Sun & environment** — real solar position (date/time/location), sky/weather intent.
- **Style intent** — plain-language finish and mood ("plaster and glass, golden hour, tropical planting") — appearance only, never form.
- **Masks** — regions the renderer may fully invent (sky, distant background, incidental people/vehicles) versus regions it must hold to the control image (the building, the plot, the site blocks).

**The renderer returns:** a high-fidelity image conditioned on that package. It never receives, and cannot alter, the parameter model.

This Control Package is the *only* thing a provider sees. That is what makes providers swappable — and what keeps the geometry untouched.

---

## AI rendering providers

AI models are **rendering providers**, behind an adapter. Examples: GPT Image, Gemini/Nano Banana, Higgsfield, and future models. Each provider has an adapter that consumes the *same* Control Package and speaks that provider's conditioning API.

- **Interchangeable at the engine boundary.** Changing providers must never require changing the geometry engine. Sitewise depends on no single vendor.
- **Not equivalent in output.** Providers differ sharply in conditioning support, consistency, and intended use (e.g. some are built for cinematic video, not geometry-locked stills). Fidelity and look will vary by provider; each needs its own adapter and tuning. The engine is insulated from this; the *quality* layer is not, and that is expected.

---

## The rendering pipeline

```
User input
  ↓
Prompt → Parameters            (AI interprets intent; emits schema-valid params only)
  ↓
Deterministic Geometry Engine  (source of truth; owns all geometry)
  ↓
Editable 3D Building           (massing mode, real-time, free)
  ↓
Presentation Request
  ↓
Control Package                (depth/normal/segmentation + camera + sun + style + masks)
  ↓
Renderer (provider adapter)    (conditioned on the Control Package; cannot alter form)
  ↓
Geometry-locked Visualization
  ↓
Export  ─────────────┐
  ↓                  │
Handoff to architect ←┘   (always the DETERMINISTIC model + brief — never the AI image)
```

The renderer receives the deterministic building (as the Control Package) as input. Its responsibility is **visual fidelity only.** The handoff to a professional carries the *model and structured brief*, not the render.

---

## The fidelity ladder (and why it is also the pricing boundary)

There are three levels of visual output. The boundary that matters — technically and commercially — is that **an AI render is a paid API call to a provider, and therefore costs Sitewise real money per image.** Free usage must never trigger a provider call.

| Level | What it is | Rendered by | Cost to us | Tier |
|---|---|---|---|---|
| **1 — Matte massing** | Real-time matte volumes, floor lines, labelled blocks, live metrics | Local (Three.js) | none | Free |
| **2 — Real-time preview** | PBR materials, sky, shadows, "nice" but not photoreal | Local (Three.js) | none | Free |
| **3 — AI photoreal** | Geometry-locked photorealistic render / cinematic | Provider API | per-image | Paid |

**"Preview Presentation Mode" means Level 2 — never Level 3.** A user can make their project look genuinely good, in real time, for free, with zero provider cost, and become emotionally invested. The paid moment is the *AI photoreal deliverable*, which is also the point of real willingness to pay.

---

## Massing Mode

Always real-time. Goals: speed, editing, iteration, measurement, accuracy. Appearance: matte materials, simple colours, labelled site blocks, live dimensions, live metrics. **Everything remains editable.**

---

## Presentation Mode

Exists for communication — impress, explain, share, present. Uses the real-time preview (Level 2) for free exploration, and **geometry-locked AI rendering (Level 3)** for the paid photoreal deliverable: photoreal exteriors, golden-hour or night lighting, weather, landscaping, cinematic flyovers.

Presentation **never replaces** the editable model. The editable deterministic model always remains the source of truth.

---

## Core principle

**Sitewise is not an AI image generator.**

Sitewise is a **deterministic building engine with an AI-powered presentation layer.**

- Users design buildings. AI presents them beautifully.
- **Accuracy is the product. Visual realism is the presentation.**
- The render is a faithful impression; the model is the truth.

---

## Pricing philosophy

Users pay for **deliverables**, not experimentation. Exploration is free so a user becomes emotionally invested in *their* project before ever meeting a paywall; the paywall appears when they want professional-quality outputs, not while they are still shaping ideas.

**Free**
- Create unlimited projects
- Edit buildings (full deterministic engine)
- Massing Mode (Level 1)
- Real-time preview of Presentation Mode (Level 2) — no AI render
- Save and reopen projects
- Generate the structured brief

**Paid Export** *(unlock the deliverable)*
- AI photoreal renders (Level 3)
- Multiple camera angles
- High-resolution, watermark-free downloads
- Presentation PDF and shareable presentation package

**Professional** *(architects, developers, power users)*
- Monthly AI-render allowance, priority and batch rendering, higher resolutions
- **BIM / IFC export and the accurate model handoff** — commercial use

> **Strategic note (keep visible):** the AI renders are the layer *any* vendor can reproduce with the same providers — so pricing them is monetizing the commodity. Sitewise's defensibility is the **accurate model, the structured brief, and the architect handoff**. Willingness-to-pay is highest for the render, so charging there is reasonable — but the moat is captured by the *export and handoff* sitting in the Professional tier. Lean into capturing those, not only the pretty picture.

---

## The Sitewise promise

Design with an accurate, deterministic 3D model.
Present it with AI-quality architectural visuals.

**The building is always real. The beauty is generated — and locked to the building that's real.**
