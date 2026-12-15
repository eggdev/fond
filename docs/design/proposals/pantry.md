---
title: Pantry screen
status: current
date: 2026-12-15
issue: ''
screen: features/fond/web/pantry-panel.ts
prototype: apps/web/src/proposals/pantry.ts
gallery: /gallery/proposal-pantry
directions: [today, a, b, c]
adopted: a
decided: 2026-12-15
retired: ''
---

# Pantry screen

## Choose

Which direction: A, B or C? "A, but …" works too.

Recommended: **A**, because groceries arrive in mixed bags across multiple trips, and A keeps append-only capture and uncertain-match review right above a calm, zone-grouped inventory.

|                   | Thesis                                                                                                                                  | Optimizes                                                                                       | Gives up                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Today             | A raw intake textarea with separate Preview and Apply overwrites unapplied batches and silently mangles "tortilla chips" and "popcorn". |                                                                                                 |                                                                                                           |
| A: Receipt stream | Groceries arrive in mixed bags, so append-only capture and inline match review lead above a calm, zone-grouped inventory.               | Rapid multi-batch pantry entry without ever losing prior adds or silently mangling snack names. | Spatial zone-by-zone kitchen browsing starts one click away behind the zone filter pills.                 |
| B: Kitchen walk   | Storage locations are how you audit a kitchen, so each zone is its own workspace.                                                       | Weekly physical inventory checks ("what is actually left in the freezer?") with zero clutter.   | Mixed grocery-bag dumping requires switching zones or trusting auto-filing to move items out of sight.    |
| C: Recipe radar   | The pantry exists to answer what you can cook tonight, so recipe readiness leads and missing ingredients double as the add flow.        | Closing the 1–2 missing ingredients needed for this week's household meal ballot.               | Tracking standalone snacks and household staples that are not tied to a recipe takes an extra tab switch. |

Renders: `docs/design/proposals/pantry/`. View: `/gallery/proposal-pantry` in development.

## Problem

Household cooks open the pantry screen when unpacking groceries, checking what is left before a store run, or picking tonight's meal from Fond's 38 recipes.
Today's intake flow splits entry into Preview and Apply inside a raw textarea, so previewing a second bag wipes the unapplied batch.
Low-confidence catalog guesses also auto-save without asking, turning `"tortilla chips"` into `Flour tortilla (10 ea)` and `"popcorn"` into `Frozen corn (340 g, freezer)`.

## Directions

- **Today:** a raw grocery intake textarea with separate `Preview` (`secondary`) and `Apply` (`primary`) buttons, an overwritten-batch notice, and a flat list of the 8 real lots from `nutrition/kitchen/pantry.json` including the two silently auto-matched rows.
- **A: Receipt stream.** One column. The title row shows the item count and `2 recipes ready`. An append-only `Add groceries` (`primary`) composer leads above an inline `Needs review` confirmation strip where `"tortilla chips"` and `"popcorn"` wait for `Keep as …` or `Match …`. Below, a `toggleGroup` filters by zone (`All`, `Freezer`, `Fridge`, `Pantry`, `Counter`) over dense zone-grouped `list` rows with instant level pills (`Full`, `Half`, `Low`, `Out`).
- **B: Kitchen walk.** A `sidebarItem` zone rail on desktop (`Freezer`, `Fridge`, `Pantry`, `Counter`, and `Needs review` under `Attention`) collapses to a labelled `select` on phones. Opening one zone shows its direct composer (`Add to Freezer`, `primary`), `Mark checked` (`ghost`), and in-place `44px` `iconButton` quantity steppers beside each lot's level badge. Opening `Needs review` dedicates the workspace to resolving uncertain matches.
- **C: Recipe radar.** In-page `tabs` lead with `Recipes (38)` and place `Pantry staples` one tab over. `Ready now` lists recipes cookable tonight (`Hot Honey Crispy Chicken Sandwiches`, `Blueberry Granola Protein Bowl`), followed by `1–2 ingredients away` with checkable missing-ingredient `checkbox` controls (`Linguine`, `Lean ground beef`, `Spinach`, `Sun-dried tomatoes`) and one `Add checked to pantry` (`primary`) action. Uncertain snack matches and staple lots live in the `Pantry staples` tab, linked from `Review 2 snacks` in the header.

No direction needs a new design-system component. Every direction shares `appendComposer`, `reviewStrip`, `loadingRows`, `emptyPantry` and `pantryFailure` in `apps/web/src/proposals/pantry-states.ts`.

## Foundations review

The craft checks verified and fixed before sharing the proposal. See [the foundations review](../../../.agents/skills/design-proposal/references/foundations.md).

| Direction | Before                                                                                                         | After                                                                                                                               | Why                                                                                                                     |
| --------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| A, B, C   | Counts sat inside `badge` with `size: 'sm'`, drawing `10px` text                                               | Every count (`8 items`, `2 recipes ready`, `38 Fond recipes`) renders as `text-caption text-fg-muted tabular-nums`                  | 12px floor and tabular numbers: `10px` counts fail readability at arm's length and jitter when quantities change        |
| A, B, C   | Loading hid the header count and shifted the composer upward                                                   | A `skeleton` of matching `h-4.5` height holds the caption slot while loading                                                        | Every state designed: the primary input stays anchored under the thumb while inventory refreshes                        |
| A, B, C   | A failed add cleared the user's typed groceries or unchecked their selected recipe ingredients                 | `Not saved` frames preserve typed text or checked boxes and place a destructive `alert` with border, icon and next step underneath  | Every state designed and three error signals: refused writes never discard user input or shift the submit button upward |
| B         | Quantity stepper buttons used compact `32px` targets                                                           | Quantity steppers use `iconButton` with `size: 'xl'` (`44px`) and item-specific `ariaLabel` (`Decrease Chicken breast`)             | 44 by 44 touch targets and accessible names: thumbs hit the intended lot and screen readers distinguish repeated rows   |
| A, B, C   | Long item names like `Sheet pan veggies (sweet potato & Brussels sprouts)` truncated on `390px` phones         | Lot and recipe titles wrap with `break-words` inside `min-w-0 flex-1` containers                                                    | Long text: two similarly prefixed frozen bags stay distinguishable at phone width                                       |
| C         | Missing-ingredient checkboxes sat without a clear submit target, and standalone snack matches were unreachable | One `Add checked to pantry` (`primary`) action sits above the recipe lists, and `Review 2 snacks` plus `Pantry staples` expose them | One primary action per view and every state designed: the checkable ingredients lead to one obvious outcome             |

Rounds: 1.

## Decision

Adopted **A: Receipt stream** on 2026-12-15. Owner reply: “A is fine for the pantry.”

Shipped in `features/fond/web/pantry-panel.ts`, `features/fond/web/pantry-rows.ts`, and `features/fond/native/pantry-panel.ts`; temporary proposal prototype and renders retired.

## Spec

- **Order of content:** Append-only grocery capture card (`textArea` with visible label `"Add groceries or receipt lines"`, tabular count caption, and the view’s single `primary` button `"Add to pantry"`) → unlocked Fond recipes summary card → inline `"Confirm N uncertain matches"` review card (shown whenever `matchStatus === 'needs-review'` lots exist) → horizontal scrollable zone filter `toggleGroup` (`variant: 'pill'`: `All`, `Needs review`, `Freezer`, `Fridge`, `Pantry`, `Counter`) → zone-grouped dense `list` / `listItem` rows (`FREEZER`, `FRIDGE`, `PANTRY`, `COUNTER`).
- **Capture semantics:** Every submission appends new lots via `fond/add-pantry-item` and never overwrites prior entries. Low-confidence or snack-modifier inputs (`"tortilla chips"`, `"popcorn"`) preserve raw text with `matchStatus: 'needs-review'` and offer concise `Keep custom`, `Use catalog match`, and `Remove` actions with item-specific `accessibleName` values.
- **Row controls:** Web rows stack vertically at phone widths (`390px`) and align horizontally from `@md`, pairing wrapping titles and `tabular-nums` quantity/level captions with `Full`, `Half`, `Low`, `Out` pill toggles and a remove `iconButton`. Native rows wrap each lot in dual-threshold `swipeRow` (`Low` / `Out` leading, `Full` trailing) with full tap parity.
- **States:** Loading uses row-shaped `skeleton` placeholders; empty uses `emptyState` with next-step copy; failed adds keep the user’s typed text and show a destructive `alert` (border, icon, text) beneath the composer.
