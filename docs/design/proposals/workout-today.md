---
title: Workout Today art-directed stage
status: current
date: 2026-12-22
issue: FOND-1000
screen: features/workout/web/today-view.ts
prototype: apps/web/src/proposals/workout-today.ts
gallery: /gallery/proposal-workout-today
directions: [today, a, b, c]
adopted: a
decided: 2026-12-22
retired: ''
---

# Workout Today art-directed stage

## Choose

Which direction: A, B or C? "A, but …" works too.

Recommended: **A**, because it pairs first-class Light and Dark studio modes with a classical 3D anatomical sculpture and unified Room Stage controls.

|                                                               | Thesis                                                                                                                    | Optimizes                                                                     | Gives up                                                       |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Today                                                         | B2B dark SaaS tokens, four stacked cards, and a grey 2D dummy make Fond feel like an issue tracker.                       | Exposing every developer control at once                                      | Emotional warmth, distance legibility, and 3D sculptural craft |
| A: Architectural Studio · Sculpted Porcelain & Obsidian       | GPU-raymarched porcelain (Sunlit Light) and satin bronze (Nocturne Dark) 3D athlete sculpture with a scrubbable timeline. | First-class Light and Dark studio warmth and seamless 3D anatomical form      | X-ray internal tendon lines and multi-button HR grids          |
| B: Spatial Room Stage & Remote · Translucent Myofascial Glass | Pair a 6-foot Room Stage rendering a refractive myofascial-glass 3D athlete (luminous muscle chains) with a phone remote. | Across-the-room internal spine and muscle-chain legibility with thumb control | Warm opaque sculptural mass; reads as a technical instrument   |
| C: Adaptive Check-In · Topographic Contour Stone              | Humane readiness check-in where Zone-2 jade or Short-Pass ember floor light illuminates a 3D topographic-contour athlete. | Peripheral HR-zone awareness across 3D contour lines and Short-Pass rhythm    | Smooth unlined stone continuity; stylized contour isolines     |

Renders: `docs/design/proposals/workout-today/`. View: `/gallery/proposal-workout-today`.

## Problem

A household member opens Fond in a living room or beside a Peloton to feel ready, adapt in one touch, and move. Today wears dark starter SaaS tokens (`#111215`, `#a6aeff` buttons, hairline boxes) around a flat grey capsule dummy on a CAD grid. None of its surfaces celebrate human sculptural form, paired Light and Dark rooms, or 6-foot distance legibility.

## Directions

- **A: Architectural Studio · Sculpted Porcelain & Obsidian** pairs warm Sunlit travertine Light Mode and Nocturne bronze-obsidian Dark Mode, toggled inline or globally. A WebGL2 3D SDF raymarcher sculpts classical musculature, cast-iron kettlebells with brushed-steel horns, soft studio shadows, floor reflections, and 3D velocity ribbons. Active 3D muscle bellies (quads, hamstrings, glutes, lats, core, shoulders) illuminate dynamically with a live `Feel:` HUD cue. Scrubbing movements morphs the athlete over 460 ms alongside a 60 fps phase bar and `0.5× form` slow motion.
- **B: Spatial Room Stage & Remote · Translucent Myofascial Glass** pairs a 6-foot Room Stage (`chrono` Dark and `chrono-light` Light) with a tactile phone remote. Active unilateral and bilateral 3D muscle bundles ignite inside the refractive glass athlete above an anti-aliased 3D radial floor protractor.
- **C: Adaptive Check-In · Topographic Contour Stone** lights `aura` Dark and `aura-light` Light stages directly from physiological readiness. Topographic 3D contour isolines ignite over active working muscle bellies in Zone-2 jade or Short-Pass warm ember light.

## Foundations review

The findings of the fresh reviewer, each applied before the owner saw the proposal. See [the foundations review](../../../.agents/skills/design-proposal/references/foundations.md).

| Direction      | Before                                                                                                                              | After                                                                                                                                             | Why                                                                                                       |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Today          | Baseline omitted `Apply adjustment`, `weeklyBudget`, and phase-grouped outline sections.                                            | Added `Apply adjustment`, `weeklyBudget`, and phase-grouped outline sections matching `today-view.ts`.                                            | Baseline fidelity so Today matches the shipped screen.                                                    |
| A, B, C        | Scoped `[data-studio-theme]` blocks inherited `:root` hover, focus, and `--shadow-button-primary` periwinkle halos.                 | Re-declared `--shadow-button-primary`, `--shadow-field-focus`, `--shadow-ring-offset`, and derived hover variables on `[data-studio-theme]`.      | Preserves WCAG AA hover contrast and removes periwinkle button halos.                                     |
| A, B, C        | Stage `<canvas>` lacked an ARIA role, blocked vertical touch scroll with `touch-none`, and had pointer-only orbit.                  | Added `role="img"`, `tabindex="0"`, `touch-pan-y`, focus ring, and `ArrowLeft`/`ArrowRight` 15-degree orbit steps.                                | Valid ARIA 1.2 naming, smooth phone scrolling, and keyboard 360-degree orbit.                             |
| A, C           | Single-field swap forms sat inside plain `div` containers.                                                                          | Wrapped adjustment fields and submit buttons in `form` elements with submit handlers.                                                             | Supports keyboard `Enter` and mobile `Go` submission.                                                     |
| A              | `sunlit` inherited dark `--panel-tint`, empty pass dot was 1.29:1, and dynamic copy lacked `tabular-nums`.                          | Set light `--panel-tint`, raised `--fg-muted`/`--disabled-fg` contrast, used `border-fg-muted` dots, and added `tabular-nums`.                    | WCAG AA 4.5:1 text contrast, 3:1 dot boundaries, and stable digits.                                       |
| B              | Swaps had 1.27:1 edges, scrubber `aria-label` omitted `01`–`05`, readouts used hardcoded uppercase, and refusal sat far from swaps. | Added 3:1 `border-fg-muted` swap frames with `Check` active state, prefixed scrubber labels, used sentence case, and placed refusal beside swaps. | Clear active state, WCAG 2.5.3 Label in Name, clean screen-reader speech, and adjacent error recovery.    |
| C              | `Ember ready` pills looked like dead buttons, field copy said `Whisper` / `Adapt`, and duration toggles omitted `tabular-nums`.     | Replaced dead pills with a `progress` meter, renamed copy to `Adapt around soreness or gear` / `Apply swap`, and added `tabular-nums`.            | Honest non-button affordances, outcome-named action, and stable numerals.                                 |
| Today          | Baseline adjust field omitted `width` in `htmlFor`, duplicating active DOM IDs across frames.                                       | Scoped `htmlFor` by `width` and `state`.                                                                                                          | Unique active input IDs across phone and desktop frames.                                                  |
| A, B, C        | Outset `shadow-ring` clipped inside `overflow-hidden`, `inset-ring` painted behind `<canvas>`, and 60s steps formatted as `0:60`.   | Painted `peer-focus-visible:inset-ring-2` on an overlay above `<canvas>` and fixed `mm:ss` math (`1:00`).                                         | Visible keyboard stage focus ring above canvas pixels and accurate timer readouts.                        |
| A, B, C        | Re-tapping an active `toggleGroup` radio emitted `''`, resetting step scrubbers to `0` and check-in mode to `ready`.                | Preserved the current step or mode when `onValueChange` emits an empty string.                                                                    | Re-activating an already-checked radio option preserves its selection.                                    |
| A              | `sunlit` inherited dark-mode `--status-online` (`#10b981`, 2.35:1 on `#faf6ef`).                                                    | Defined light-mode `--status-*` tokens (`--status-online: #1b6b46`, 6.29:1).                                                                      | WCAG 1.4.11 3:1 contrast for Room Stage online indicator dots.                                            |
| A, B           | Load label stayed fixed at `35 lb kettlebell`, and step indices wrapped back to step 1 at the end.                                  | Resolved per-step load (`35 lb`, `30 lb`, `Bodyweight`), clamped indices, and finished on the final step.                                         | Accurate load per movement and clean end-of-workout completion.                                           |
| B, C           | Active `Swap calf` overflowed 390 px padding, and C’s inline `items-end` swap form shifted on error.                                | Used compact `ghost` buttons inside swap borders on B, and stacked C’s swap field above `Apply swap`.                                             | Clean 390 px active swap fit and stable error layout.                                                     |
| A, B, C        | Alternating rep telemetry drifted across side-switches, and live OS Reduce Motion toggles needed a `change` listener.               | Locked `repPeriod` to `totalPeriod / 2` for alternating clips and wired a `matchMedia` listener.                                                  | Phase-locked HUD cues and immediate OS reduced-motion response.                                           |
| Today, A, B, C | Refused fields snapped back on edit, B’s `Pause room stage` left canvas running, and `12m pass` step-back stalled at `03/03`.       | Seeded editable refused drafts in `init`, wired `stagePaused` / `Resume room stage`, and pre-clamped step indices.                                | Editable refused recovery and accurate stage pause and step-back controls.                                |
| A, B, C        | Studio focus rings were under 2:1, and `chrono` and `aura` inherited dark `#a62e3a` danger borders below 3:1.                       | Used opaque `var(--focus)` on focus rings and field borders, and set `#e03e2f` danger tokens on dark studio themes.                               | WCAG 1.4.11 3:1 contrast for focus rings and error borders across all six studio themes.                  |
| A              | Clicking A’s `Sun` or `Moon` toggle locked out global presets, and `Adapt today’s workout` stayed fixed open in `refused`.          | Scoped `localScheme` to `presetRevision` and seeded `adjustOpen` from the initial `refused` prop.                                                 | Global appearance presets always update A, and the disclosure toggle works in every state.                |
| A, B, C        | Under reduced motion, 360-degree orbit snapped pose progress from `0.26` to `0.92`, and Canvas 2D fallback ignored `darkMode`.      | Synced reduced-motion `elapsedS` to `heroElapsedFor` with zeroed inertia and forwarded `darkMode` to Canvas 2D fallback palettes.                 | Pose-stable reduced-motion 360-degree orbit and Light and Dark parity on 2D fallback.                     |
| A, B, C        | Under reduced motion, scrubbing movements left `baseYaw` stuck at 18 degrees and carried over `userYawOffset`.                      | Updated `baseYaw` to `loadedMain.clip.camera` and reset `userYawOffset` on reduced-motion clip changes.                                           | Scrubbing under reduced motion immediately shows each movement’s authored camera angle without animation. |

Rounds: 8. The last round returned no finding.

## Decision

Adopted **A** on 2026-12-22: "A is good" (chosen after adding paired Light and Dark studio modes and live 12-muscle 3D illumination on [PR #42](https://github.com/eggdev/fond/pull/42)). Build ticket: `FOND-1000`.

## Spec

- **Themes**: Scope the Today screen to `data-studio-theme="sunlit"` in Light Mode and `data-studio-theme="nocturne"` in Dark Mode, with an inline `Sun` or `Moon` toggle button.
- **3D Stage**: Render the WebGL2 GLSL 300 es 3D SDF sculpture (`artStageCanvasMount`) with Canvas 2D fallback, 360-degree drag and arrow-key orbit, and reduced-motion freeze.
- **Live Muscle Illumination**: Highlight active 3D muscle bellies (`evaluateMuscleActivation`) in terracotta glaze (Light) or molten copper-amber (Dark), paired with a live `Feel:` HUD cue.
- **Stage Bar**: Show the 60 fps phase bar, `Feel:` active muscle cue, phase and breath labels, and a `0.5× form` slow-motion toggle (`aria-pressed`).
- **Desktop Room Stage (1024 px)**: Split 8 columns for the 3D stage (with rear Up Next ghost and cue strip) and 4 columns for controls.
- **Phone (390 px)**: Stack the 3D stage above the workout title, tabular hero metric (`3×12` or `1:00`), 5-step phase scrubber, and primary action row.
- **Controls & Preserved Flows**: Keep one primary `Start workout` (or `Resume workout`) button, `Join live session` when household sync is active, and `Gear & streak` navigation.
- **Short Pass & Swap Disclosure**: Provide the `Short passes` banked dot bar (`Fold to 12m` / `Low energy 15m`) and a collapsible soreness or gear swap `form`.
- **States**: Render `skeleton` placeholders while loading, `emptyState` cards for rest day, load error, and ended access, and inline `field` refusal recovery on invalid swaps.
