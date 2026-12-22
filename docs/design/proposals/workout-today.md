---
title: Workout Today redesign
status: proposed
date: 2026-12-21
screen: features/workout/web/today-view.ts
prototype: apps/web/src/proposals/workout-today.ts
gallery: /gallery/proposal-workout-today
directions: [today, a, b, c]
adopted: ''
decided: ''
retired: ''
---

# Workout Today redesign

## Choose

Which direction: A, B or C? "A, but …" works too.

Recommended: **A**, because Today’s job is starting with confidence. A puts the living 3D movement first and keeps passes and swaps one tap away.

|                       | Thesis                                                                                                                  | Optimizes                                     | Gives up                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------- |
| Today                 | Four stacked cards, four generator buttons, a debug-boxed 3D preview, and duplicate swap tools bury the start decision. | Exposing every control at once                | Visual hierarchy and a calm entry                                   |
| A: Kinetic Studio     | Put the living 3D figure on a quiet full-bleed stage and fold outline and swaps into expandable context.                | Immediate form comprehension and a calm start | Upfront HRV numbers and an always-expanded outline                  |
| B: Spatial Room Stage | Split by posture: desktop becomes a 6-foot-readable Room Stage, while phone becomes a paired one-thumb Tactile Remote.  | Living-room and Peloton training at distance  | Layout parity across devices and browsing the full outline on phone |
| C: Kind Companion     | Lead with a humane body check-in and elevate the earned Short-Session Pass into the hero ritual.                        | Sustainable habit on low-energy or sore days  | Immediate full-stage spectacle; the figure sits second              |

Renders: `docs/design/proposals/workout-today/`. View: `/gallery/proposal-workout-today`.

## Problem

A household member opens Fond before training to confirm today’s plan, check readiness, adapt for soreness or fatigue, and start moving. Today traps the 3D mannequin in a diagnostic box and competes with four generator buttons. It also duplicates swap flows across Adjust and Fond Agent, burying the decision to start across four stacked blocks.

## Directions

- **A: Kinetic Studio** puts a borderless 3D stage first on desktop and right below the workout title on phone. It removes debug chrome (`3D form demo`, `Drag to rotate 360°`). A quiet rail holds readiness, `Start workout`, an expandable swap card, a pass indicator with `Use 12m pass`, and a collapsible outline. The outline chevron uses `transition-transform` (`120ms` `--speed-quick`, `cubic-bezier(0.23, 1, 0.32, 1)` `--ease-out`, zeroed under `prefers-reduced-motion`). Adoption needs a shared chrome-free `mannequinCanvas` component.
- **B: Spatial Room Stage** couples two device postures around `LivePlayback`. Desktop renders a 6-foot-readable Room Stage with oversized target readouts and an `Up next` card. Phone renders a one-thumb Tactile Remote with queued title and duration, paired transport controls, and outlined one-thumb swap toggles (`Swap calf moves`, `Remove jumping`, `Shorten to 12m`). Adoption needs a shared posture and handoff controller component.
- **C: Kind Companion** leads with a three-mode `toggleGroup` check-in (`Ready · 28m`, `Gentle · 20m`, `Short pass · 12m`). It updates the session summary and primary action live. The Short-Session Pass bank and Apple Health / household notes sit in a hero card above one calm adaptation prompt. Clicking any `Today’s rhythm` row updates a captioned 3D preview. It uses existing design-system components (`toggleGroup`, `progress`, `card`, `field`, `item`).

## Foundations review

The findings of the fresh reviewer, each applied before the owner saw the proposal. See [the foundations review](../../../.agents/skills/design-proposal/references/foundations.md).

| Direction | Before                                                                                                                                | After                                                                                                                                                                                               | Why                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Today     | Baseline omitted `Apply adjustment`, `weeklyBudget`, and phase-grouped outline sections.                                              | Added `Apply adjustment`, `weeklyBudget`, and phase-grouped outline sections matching `today-view.ts`.                                                                                              | Baseline fidelity so Today matches the shipped screen.                     |
| A         | `iconButton` sizes (`sm`/`xl`) mismatched `Start workout` (36 px) and failed 44 px coarse targets.                                    | Switched preview arrows and Adjust to `button` `size: 'icon'` (36 px visual, 44 px touch) and `min-h-control` on the outline trigger.                                                               | 44×44 touch targets and aligned row hierarchy.                             |
| A         | `Ready to push` used `badge` `size: 'sm'` (10 px uppercase).                                                                          | Removed `size: 'sm'` so the badge uses the 12 px default.                                                                                                                                           | 12 px legibility floor on phones.                                          |
| A         | Passive `Ready` pass tiles used `border-line-strong bg-selected` and dead `div` boxes.                                                | Replaced with passive dots and a real `Use 12m pass` secondary button.                                                                                                                              | Accent restraint and real buttons instead of dead tiles.                   |
| A         | Preview heading preceded `h1`, desktop reordered columns in CSS, and BPM range broke mid-range.                                       | Put `h1` first on phone, natural left-to-right desktop DOM order, `Typography.large` preview title, and `whitespace-nowrap` on the zone segment.                                                    | Valid heading order, Tab alignment, and readable ranges.                   |
| A         | Outline trigger used `px-2`, static chevron, `transition-control`, duplicate alert, and unguarded `Apply swap`.                       | Flushed trigger edges, used `transition-transform duration-(--speed-quick) ease-(--ease-out)`, kept `field` error only, disabled empty `Apply swap`, and matched loading heights with `aria-label`. | Shared edges, crisp motion, 3-signal errors, and zero layout shift.        |
| A         | Decorative pass dots carried `aria-label` on a `div`, and paired icon buttons used `gap-1.5` (6 px).                                  | Switched dot container to `aria-hidden="true"` and widened button gap to `gap-2` (8 px).                                                                                                            | Valid ARIA 1.2 attributes and non-overlapping 44×44 touch targets.         |
| B         | `Typography.h2` added 40 px margin, `3 × 12 reps` used accent color, badges were 10 px, and `Up next` skipped heading levels.         | Removed top margin gap, set metric to `text-fg`, upgraded badges to 12 px / `lg`, and used `Typography.large` for `Up next`.                                                                        | Parent-gap spacing, accent restraint, 12 px floor, and valid headings.     |
| B         | Transport controls towered over `Start on iPad`, phone omitted workout title/duration, and desktop loading skeleton was 192 px short. | Matched transport buttons with `size: 'icon'`, showed title and duration before start, and matched 128-unit desktop skeleton with `aria-label`.                                                     | Consistent row alignment, clear queued context, and zero layout shift.     |
| B         | Unselected `toggleGroup` swaps lacked boundaries, refusal copy named missing chips, and desktop badge printed raw IDs.                | Used outlined `toggle` (`size: 'lg'`) inside a labeled `role="group"`, fixed refusal copy, and mapped active IDs to labels.                                                                         | Visible interactive affordance, accurate recovery, and user-facing labels. |
| C         | `toggleGroup` `variant: 'pill'` wrapped onto 2 lines at 32 px height with no accessible name.                                         | Used a non-wrapping responsive `toggleGroup` grid with `min-h-control` (44 px) items and `aria-label="Session intensity"`.                                                                          | Concentric geometry, 44×44 touch targets, and screen-reader label.         |
| C         | Empty pass slot used `bg-surface-raised`, `h4` skipped headings, icons shrank on wrap, and placeholder clipped.                       | Used a dashed pill, `Typography.small` header, `shrink-0` icons, shorter placeholder, and disabled `Adapt plan` when empty.                                                                         | Proper surface hierarchy, valid headings, and crisp mobile layout.         |
| C         | `Today’s rhythm` rows did nothing, 3D preview lacked a caption, and loading skeleton was 48 px short.                                 | Wired row clicks to update the captioned 3D preview with `aria-current="true"` and matched `height: 60` loading skeleton with `aria-label`.                                                         | Interactive preview clarity and zero layout shift.                         |

Rounds: 4. The last round returned no finding.

## Decision

## Spec
