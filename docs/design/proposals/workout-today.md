---
title: Workout Today art-directed stage
status: proposed
date: 2026-12-22
screen: features/workout/web/today-view.ts
prototype: apps/web/src/proposals/workout-today.ts
gallery: /gallery/proposal-workout-today
directions: [today, a, b, c]
adopted: ''
decided: ''
retired: ''
---

# Workout Today art-directed stage

## Choose

Which direction: A, B or C? "A, but …" works too.

Recommended: **A**, because it replaces dark SaaS chrome with a sunlit movement studio while unifying solo phone scrubbing and the 6-foot Room Stage.

|                                  | Thesis                                                                                                                      | Optimizes                                                             | Gives up                                                       |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------- |
| Today                            | B2B dark SaaS tokens, four stacked cards, and a grey wireframe dummy make Fond feel like an issue tracker.                  | Exposing every developer control at once                              | Emotional warmth, distance legibility, and sculptural craft    |
| A: Sunlit Architectural Studio   | Warm daylight travertine, a volumetric clay-lit figure with terracotta motion-arc ribbons, and a scrubbable phase timeline. | Daylight living-room presence and instant biomechanical form clarity  | Dark telemetry density and multi-button HR generators          |
| B: Anodized Chronograph & Remote | Pair a 6-foot-readable titanium Room Stage (3D protractor floor, stroboscopic arcs) with a hardware-style phone remote.     | Across-the-room Peloton or floor legibility and blind thumb control   | Daylight softness; reads as an intense precision instrument    |
| C: Atmospheric Zone Stage        | Physiological readiness lights the room: Zone-2 jade or Short-Pass warm ember horizon light rim-lights the figure.          | Peripheral HR-zone awareness and guilt-free Short-Pass sustainability | Bright daylight contrast; relies on nocturnal atmospheric glow |

Renders: `docs/design/proposals/workout-today/`. View: `/gallery/proposal-workout-today`.

## Problem

A household member opens Fond in a living room or beside a Peloton to feel ready, adapt in one touch, and move. Today wears dark starter SaaS tokens (`#111215`, `#a6aeff` buttons, hairline boxes) around a flat grey capsule dummy on a CAD grid. None of its surfaces celebrate physical movement, daylight rooms, or 6-foot distance legibility.

## Directions

- **A: Sunlit Architectural Studio** steps into a warm travertine palette (`data-studio-theme="sunlit"`) with espresso ink and terracotta accents. The stage renders an anatomical V-taper athlete, hollow cast-iron kettlebell handles, C2 ballistic swing timing, and velocity-flared ribbons. Scrubbing movements physically morphs the athlete over 460 ms alongside a 60 fps phase bar and `0.5× form` slow motion.
- **B: Anodized Chronograph & Remote** pairs a live obsidian-titanium Room Stage (`data-studio-theme="chrono"`) with a physical-instrument phone remote. The 3D floor projects a biomechanical protractor ring with 15-degree ticks, 5-joint axle markers, and orbit momentum inertia. Signal-vermilion stroboscopic swing arcs pair with a vector Zone-2 HR corridor.
- **C: Atmospheric Zone Stage** lights a nocturnal mineral canvas (`data-studio-theme="aura"`) directly from physiological state. Zone-2 jade horizon light and ground-force breath rings shift live to warm ember-gold under `Pass · 12m`. The floor glow rim-lights the sculpted figure and trails a velocity-modulated comet arc.

## Foundations review

The findings of the fresh reviewer, each applied before the owner saw the proposal. See [the foundations review](../../../.agents/skills/design-proposal/references/foundations.md).

| Direction      | Before                                                                                                                              | After                                                                                                                                             | Why                                                                                                    |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Today          | Baseline omitted `Apply adjustment`, `weeklyBudget`, and phase-grouped outline sections.                                            | Added `Apply adjustment`, `weeklyBudget`, and phase-grouped outline sections matching `today-view.ts`.                                            | Baseline fidelity so Today matches the shipped screen.                                                 |
| A, B, C        | Scoped `[data-studio-theme]` blocks inherited `:root` hover, focus, and `--shadow-button-primary` periwinkle halos.                 | Re-declared `--shadow-button-primary`, `--shadow-field-focus`, `--shadow-ring-offset`, and derived hover variables on `[data-studio-theme]`.      | Preserves WCAG AA hover contrast and removes periwinkle button halos.                                  |
| A, B, C        | Stage `<canvas>` lacked an ARIA role, blocked vertical touch scroll with `touch-none`, and had pointer-only orbit.                  | Added `role="img"`, `tabindex="0"`, `touch-pan-y`, focus ring, and `ArrowLeft`/`ArrowRight` 15-degree orbit steps.                                | Valid ARIA 1.2 naming, smooth phone scrolling, and keyboard 360-degree orbit.                          |
| A, C           | Single-field swap forms sat inside plain `div` containers.                                                                          | Wrapped adjustment fields and submit buttons in `form` elements with submit handlers.                                                             | Supports keyboard `Enter` and mobile `Go` submission.                                                  |
| A              | `sunlit` inherited dark `--panel-tint`, empty pass dot was 1.29:1, and dynamic copy lacked `tabular-nums`.                          | Set light `--panel-tint`, raised `--fg-muted`/`--disabled-fg` contrast, used `border-fg-muted` dots, and added `tabular-nums`.                    | WCAG AA 4.5:1 text contrast, 3:1 dot boundaries, and stable digits.                                    |
| B              | Swaps had 1.27:1 edges, scrubber `aria-label` omitted `01`–`05`, readouts used hardcoded uppercase, and refusal sat far from swaps. | Added 3:1 `border-fg-muted` swap frames with `Check` active state, prefixed scrubber labels, used sentence case, and placed refusal beside swaps. | Clear active state, WCAG 2.5.3 Label in Name, clean screen-reader speech, and adjacent error recovery. |
| C              | `Ember ready` pills looked like dead buttons, field copy said `Whisper` / `Adapt`, and duration toggles omitted `tabular-nums`.     | Replaced dead pills with a `progress` meter, renamed copy to `Adapt around soreness or gear` / `Apply swap`, and added `tabular-nums`.            | Honest non-button affordances, outcome-named action, and stable numerals.                              |
| Today          | Baseline adjust field omitted `width` in `htmlFor`, duplicating active DOM IDs across frames.                                       | Scoped `htmlFor` by `width` and `state`.                                                                                                          | Unique active input IDs across phone and desktop frames.                                               |
| A, B, C        | Outset `shadow-ring` clipped inside `overflow-hidden`, `inset-ring` painted behind `<canvas>`, and 60s steps formatted as `0:60`.   | Painted `peer-focus-visible:inset-ring-2` on an overlay above `<canvas>` and fixed `mm:ss` math (`1:00`).                                         | Visible keyboard stage focus ring above canvas pixels and accurate timer readouts.                     |
| A, B, C        | Re-tapping an active `toggleGroup` radio emitted `''`, resetting step scrubbers to `0` and check-in mode to `ready`.                | Preserved the current step or mode when `onValueChange` emits an empty string.                                                                    | Re-activating an already-checked radio option preserves its selection.                                 |
| A              | `sunlit` inherited dark-mode `--status-online` (`#10b981`, 2.35:1 on `#faf6ef`).                                                    | Defined light-mode `--status-*` tokens (`--status-online: #1b6b46`, 6.29:1).                                                                      | WCAG 1.4.11 3:1 contrast for Room Stage online indicator dots.                                         |
| A, B           | Load label stayed fixed at `35 lb kettlebell`, and step indices wrapped back to step 1 at the end.                                  | Resolved per-step load (`35 lb`, `30 lb`, `Bodyweight`), clamped indices, and finished on the final step.                                         | Accurate load per movement and clean end-of-workout completion.                                        |
| B, C           | Active `Swap calf` overflowed 390 px padding, and C’s inline `items-end` swap form shifted on error.                                | Used compact `ghost` buttons inside swap borders on B, and stacked C’s swap field above `Apply swap`.                                             | Clean 390 px active swap fit and stable error layout.                                                  |
| A, B, C        | Alternating rep telemetry drifted across side-switches, and live OS Reduce Motion toggles needed a `change` listener.               | Locked `repPeriod` to `totalPeriod / 2` for alternating clips and wired a `matchMedia` listener.                                                  | Phase-locked HUD cues and immediate OS reduced-motion response.                                        |
| Today, A, B, C | Refused fields snapped back on edit, B’s `Pause room stage` left canvas running, and `12m pass` step-back stalled at `03/03`.       | Seeded editable refused drafts in `init`, wired `stagePaused` / `Resume room stage`, and pre-clamped step indices.                                | Editable refused recovery and accurate stage pause and step-back controls.                             |

Rounds: 5. The last round returned no finding.

## Decision

## Spec
