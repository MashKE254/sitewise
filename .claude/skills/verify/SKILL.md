---
name: verify
description: Build, launch, and drive the Sitewise app to observe a change working end-to-end.
---

# Verifying Sitewise changes

Surface: GUI — Vite + React + react-three-fiber canvas at http://localhost:5173.

## Launch

```bash
npm run dev          # background; ready in <1s on port 5173
```

## Drive (Playwright against system Edge — no browser download)

Install `playwright` in the scratchpad (NOT the project) and launch with
`chromium.launch({ channel: 'msedge', headless: true })`. WebGL renders fine
headless; screenshots show the scene.

Handles that work:

- Rail controls are ordinary DOM: `getByRole('button', { name: 'House' })`,
  `.block-list`, `.block-size input[type="range"]` (focus + ArrowRight to
  step), `input[type="number"]` in Pro mode (`.fill()`).
- Scene state is observable through the drei `<Html>` label chips — they are
  DOM divs. Locate by anchored regex (e.g. `/^Swimming pool · 8 × 4 m$/`;
  expect ~3 nested matches, same box) and use `boundingBox()` to read a
  block's screen position before/after a drag.
- Drag a block: `page.mouse.down()` at its label centre, move in ~20 steps,
  `up()`. The camera does not move during a block drag (OrbitControls is
  disabled by DragControls), so label-box deltas isolate block movement.

## Gotchas

- Any drei `<Html>` chip is a DOM element ABOVE the canvas; without
  `style={{ pointerEvents: 'none' }}` on the Html wrapper it swallows
  pointer events and the canvas never sees them (drag/orbit silently dead).
- r3f ignores `stopPropagation` once use-gesture has captured the pointer —
  overlapping draggables need explicit gesture ownership (see
  `activeDragRef` in `src/scene/Scene.tsx`).
- After a camera drag, r3f suppresses click (>2px movement), so
  `onPointerMissed` deselection does not fire from orbiting.
