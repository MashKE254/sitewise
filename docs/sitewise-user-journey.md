# Sitewise — Core User Journey

**Persona:** the plot owner (primary persona)
**Companion to:** the core PRD
**Purpose:** the canonical happy path — what using Sitewise actually feels like, moment by moment.

---

## Who

**Amara, 34.** She and her husband bought a plot two years ago — an irregular corner piece, not a neat rectangle — and have been "planning to build" ever since. She has a house in her head: three bedrooms, a garden where the kids can play, a small pool if it fits. She has no architectural training, has never opened CAD software, and has been putting off talking to an architect because she can't explain what she wants without feeling like she's wasting their time (and her money). She has a photo of the plot's dimensions from the survey document on her phone.

**Her real question isn't "design me a house." It's "what would my idea actually look like on my land — and can I show my husband?"**

---

## The journey

### Stage 1 — Arrival (0:00)

**Does:** Lands on Sitewise from a link a friend sent. No sign-up wall.
**Sees:** An example plot on screen is already turning into a small building on its own. A single clear invitation: *"Start with your idea."* Three ways in — a gallery of building types, a few quick questions, or a text box.
**Feels:** Curious, not intimidated. Nothing is asking her to know anything yet.

> **Design note (Principle 3 — fast by default):** she is shown a *result*, not a blank canvas or a form. The product proves it works before asking her for anything.

---

### Stage 2 — Her idea, on screen (0:15)

**Does:** She types into the box: *"a three bedroom house with a garden and a small pool."*
**Sees:** Within a couple of seconds, a real, matte 3D house appears on a generic pad — three-bedroom footprint, a single storey, oriented simply. A garden zone and a labelled "Pool" block sit beside it.
**Feels:** A small jolt of delight. *That's roughly it.* For the first time, the thing in her head is in front of her eyes.

> **Design note (Principle 1 — determinism):** her sentence didn't draw the house — it was read into parameters (type: house, bedrooms: 3, blocks: [garden, pool]) and the engine drew an *exact* model. What she's looking at is real geometry, not a plausible picture. That's why the next steps can build on it.

**Elapsed: under 30 seconds to a building. This is the moment that earns everything after it.**

---

### Stage 3 — Making it feel like *hers* (0:30 – 4:00)

**Does:** She nudges it. Adds a second storey with a drag. Widens the footprint a little. Moves the pool from the side to the back, behind the garden. Tries the "show me another option" button and gets a different layout to compare.
**Sees:** Every change updates instantly and correctly. Live labels show real metres and a running floor area. The pool block re-labels itself "Pool · 6 × 3 m" as she resizes it; it won't let her drag it off the plot.
**Feels:** Absorbed. This is the fun part — she's *composing*, not operating software. No menus she doesn't understand.

> **Design note (Principle 4 — one product):** she's in Simple mode and never sees a parameter she doesn't need. The same model an architect would open in Pro mode is underneath — she just isn't shown the depth yet.

---

### Stage 4 — Putting it on her real land (4:00 – 8:00)

**Does:** A gentle prompt: *"Want to see it on your actual plot?"* She taps yes, finds her corner plot on the satellite map, and enters the dimensions from her survey photo — segment by segment, because the plot isn't rectangular. She nudges the outline to line up with the fence and the road edge.
**Sees:** Her scaled plot outline drops onto the satellite image. Her house re-sits itself on the true boundary. One corner of the two-storey footprint now pushes close to the edge — she can *see* it's tight.
**Feels:** A useful jolt of reality. Better to learn this now than from an architect's invoice.

> **Design note (Principle 3 — precise on demand):** entering real dimensions was an *upgrade she chose after* falling for the concept — never a gate before it. Had the product demanded her survey numbers first, she'd have closed the tab at Stage 1.
>
> A soft, non-binding note appears: *"Plots like this usually support around two to three storeys and roughly half the plot covered — general guidance, check with a local professional."* No red X, no "non-compliant." Just enough to keep her sketch realistic.

---

### Stage 5 — Making it beautiful (8:00 – 10:00)

**Does:** She switches to Presentation mode.
**Sees:** The house gains real materials — plaster walls, a pitched roof, glass. The garden becomes real planting; the pool becomes actual water. A real sky sits behind it, and as she scrubs the time of day, the shadow of the house sweeps across the garden — she notices the afternoon shade falls exactly where she'd want the kids to play. She walks the camera up to the front door.
**Feels:** *This is my house.* Not a diagram — something she wants to look at, and show.

> **Design note (Principle 2 — envisioning is a first-class outcome):** for Amara, *this* is the payoff, and it would be complete even if she never hired anyone. And because the pretty view is built on the exact same accurate model, what she's falling for is a house that could truly sit on her land — the dream is honest, not a fantasy that sets her up for disappointment.

---

### Stage 6 — The handoff (10:00 – 11:00)

**Does:** She shows her husband on the phone that evening (she'd saved it; it reopened exactly where she left it). The next day she chooses *"Send to an architect."*
**Sees:** Alongside the 3D model, a plain-language brief has been assembled from everything she did: three-bedroom two-storey house, ~[X] m² footprint on her [Y] m² corner plot, garden and 6 × 3 m pool at the rear, the envelope note, and her original words. It goes to an architect through the platform.
**Feels:** Relieved and in control. She's not walking in empty-handed hoping to be understood — she's handing over a clear starting point.

> **Design note (Principle 1, again):** the reason this handoff is worth anything is that the architect receives *accurate* geometry and a structured brief, not a mood-board image. The output is a head start, not something to delete and redo.

---

## End state

In roughly **ten minutes**, across one or two sittings, Amara went from *"I have a plot and a vague idea I can't express"* to:

- an accurate 3D house on her real, irregular plot,
- a version beautiful enough to show her husband and, later, a lender,
- and a structured brief an architect can start from instead of a blank page.

She did it with **zero architectural vocabulary**, never opened a manual, and was never asked to know anything before she was shown something.

---

## Where the journey could have been lost — and wasn't

The design of the flow is mostly about *not* losing her. The failure points, and how the order avoids them:

| Risk | What kills the user | How the journey avoids it |
|---|---|---|
| Asking for the survey document first | She doesn't have it to hand → closes the tab | Real plot is Stage 4, an upgrade — *after* she's hooked |
| A blank canvas on arrival | She doesn't know where to start → leaves | Stage 1 shows a result before asking anything |
| Requiring architectural terms | "Setback? Plot ratio? Massing?" → intimidated | Plain-language input; jargon lives only in Pro mode |
| A pretty AI image that can't be built | Architect deletes it → the handoff is worthless | Deterministic engine → the model is real, so it survives |
| Photoreal rendering during editing | Laggy, slow iteration → frustration | Presentation mode is separate and on-demand |
| Losing her progress between sittings | She has to redo it → doesn't come back | State is saved; it reopens where she left off |

**The single principle underneath all of it:** charge the user time only where she perceives value. Sixty seconds of setup before she sees anything feels like a wall; ten minutes of shaping a house she can already see feels like play. Same clock, opposite experience — and the ordering is the product.

---

## The two questions this journey has to keep answering

> Did Amara **finally see** the house she'd been imagining — accurately, on her own land?

> When the architect opens what she sent — do they **build on it, or delete it?**

If both are yes, the core works.
