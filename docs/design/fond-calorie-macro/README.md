# Handoff: Fond — app shell + calorie/macro tracking

## Overview

Fond is a personal iOS wellness app: calorie/macro tracking today, with recipes, kitchen inventory, and workout planning to follow. Its differentiator is an **adaptive layer** — it reads sleep, training load, and recent behavior (from Apple Health plus its own logs) and adjusts targets and plans to the state you're actually in, explaining every adjustment in one sentence and letting you revert it in one tap.

This bundle covers: the brand mark, the design system, and the **app shell + calorie/macro experience** (Today, calorie detail, log flow, Trends, Plan, Library).

Tagline: **Be fond of you.**

## About the design files

The files in this bundle are **design references created in HTML** — prototypes that show intended look and behavior. They are **not production code to copy**. The task is to **recreate these designs in the target codebase**, using its established patterns. This app is **iOS-only, single user**, so the expected target is **SwiftUI** (native charts/gestures/HealthKit); if you instead implement in React Native or web, keep the token values and layout rules below exact and re-derive the gesture behavior natively.

Notes for a SwiftUI implementation:
- The HTML prototype uses `<svg>` for rings, sparklines, and the scrub chart. In SwiftUI these are `Circle().trim()`, `Path`, or Swift Charts.
- Scroll-sticky headers/footers in the prototype (`position: sticky`) map to a fixed header/footer outside the `ScrollView`.
- Apple Health is the source for weight, sleep, steps, heart rate, and recorded workouts. Everything else (food logs, targets, adaptation decisions) is Fond's own data.

## Fidelity

**High-fidelity.** Colors, typography, spacing, radii, and copy are final. Recreate pixel-accurately at 390pt content width (402pt device). Type sizes are in px in the prototype; treat them as pt.

## Product decisions already made

These were resolved with the product owner and should not be re-litigated during implementation:

| Decision | Resolution |
| --- | --- |
| Navigation | State-first. 4 tabs: **Today · Trends · Plan · Library**. No center tab button. |
| Logging entry point | Floating brass pill above the tab bar, label carries context (`Log · 1,160 left`). Long-press → log-type menu; tap → most likely type for the time of day. |
| Today chrome | Pinned date rail only. No logo, no avatar, no nav title. |
| Date rail range | Infinite backwards (lazy-load a few days either side of the selection), 3 days forward. Past = actuals (read-only except editing an entry), today = live, future = plan. |
| Today order | 1) date rail 2) adaptive statement 3) calorie hero + macros 4) recorded workout 5) logged meals. |
| Adaptive statement | Full card → tap "Sounds good"/"Keep my targets" → collapses to a one-line brass receipt. Quiet days show the one-liner from the start. **No dismiss X** — adjustments are reversible, not dismissible. |
| Hero number | Tap toggles **remaining ↔ consumed**; default remaining; choice persists. |
| Macros | Three thin bars (never concentric rings). Hero taps into a macro/energy detail screen. |
| Workouts | **Recorded only** (from Apple Health) for now. Planned/guided training shows a "Coming soon" row. Training burn is **not** credited back to food targets automatically (rule toggle exists in Plan, default off). |
| Meals list | Logged entries only, chronological. No planned/ghost rows yet. |
| Log flow | Recents-first (no keyboard on open) → **one-tap log at last-used portion** with an Undo toast; portion screen only for new foods or explicit "adjust". |
| Trends | Pinned metric cards with sparklines → full detail with scrub chart. Comparison series available inside a detail screen, not as its own tab. |
| Plan | Weight-loss rate, calorie/macro targets, windows, adaptation rules. Meal/training scheduling later. |
| Library | Foods, saved meals, (soon) recipes/inventory/workouts, body & health data, integrations, preferences. |
| Voice | Second person, present tense, one idea per sentence: observation then adjustment. Never streaks, guilt, or medical claims. |

## Design tokens

### Color

Surfaces / ink

| Token | Hex | Use |
| --- | --- | --- |
| canvas | `#0E0D0A` | screen background |
| surface | `#17150F` | cards, lists |
| raised | `#201D16` | hero tile, adaptive card |
| hairline | `#2A261C` | dividers, track fills, chips |
| border | `#24211A` | card border on surface |
| border-raised | `#35301F` | card border on raised |
| border-strong | `#4A4230` | outline buttons, toast border |
| text-primary | `#F7F2EA` | |
| text-secondary | `#B8AE9C` | |
| text-tertiary | `#A39A8B` | micro labels, metadata (min 4.9:1 on surface) |
| text-body-warm | `#DCD4C6` | body copy inside cards |

Brand

| Token | Hex |
| --- | --- |
| brass (brand) | `#D2A132` |
| brass-hover | `#E8A553` |
| brass-highlight | `#EED79A` |

Semantic state (state only — never decoration)

| Token | Hex | Meaning |
| --- | --- | --- |
| optimal | `#43B39B` | in range, recovered |
| good | `#9FBF4F` | on track |
| watch | `#D2A132` | drifting |
| needs-care | `#D97A5C` | out of range (never framed as failure) |
| needs-care-text | `#E8907A` | over-target numerals on dark |
| rest | `#6FA8C7` | sleep, hydration, recovery |
| over-border | `#4A3128` | hero card border in over-target state |

Macro channels — fixed hues, never reassigned: **protein `#43B39B`, carbs `#D2A132`, fat `#D97A5C`**.

### Typography

| Role | Family | Size / weight / tracking |
| --- | --- | --- |
| Metric (hero) | Sora 700 | 44–56px, tracking −5% |
| Title | Sora 600/700 | 24–30px, tracking −4% |
| Section heading | Sora 600 | 15.5–19px, tracking −3% |
| Row title | Hanken Grotesk 600 | 14.5–15px |
| Body | Hanken Grotesk 400 | 14–16px, line-height 1.5 (14.5 for row titles) |
| Metadata | Hanken Grotesk 400 | 12.5–13px, `text-tertiary` |
| Micro label | DM Mono 400/500 | **11px minimum**, uppercase, tracking 0.10–0.18em |

Rules: numerals are always Sora, tabular — a changing number must not shift layout. Units are Hanken at 40–50% of the numeral size, never Sora. Body floor 14px, 12.5px for secondary metadata, 11.5px for unit suffixes; micro labels never below 11px. One title per screen.

### Space, radius, elevation

- 4pt base scale: 4 · 8 · 12 · 16 · 24 · 32 · 48.
- Screen gutter **20**; card padding **16–20**; section gap **28**; sibling groups use flex `gap`, not margins.
- Radius: **8** chips · **14** rows/toasts · **20** cards · **24** tab bar · **28** sheets & hero tile · pill (9999) for controls.
- Depth = surface steps + hairlines. Shadow only on sheets and floating elements: `0 14px 34px rgba(0,0,0,0.5)` (pill), `0 18px 40px rgba(0,0,0,0.55)` (toast/sheet).
- Every tappable element ≥ 44×44.

### Motion

- Scrub tracks the finger 1:1, **no easing, no lag** (direct manipulation must feel physical); haptic tick on each data point.
- State changes 180ms ease-out; sheets 260ms; numbers count up on first paint only; rings draw once on entry and never loop. No parallax, no bounce.

## Screens

Device 402×874 (iPhone 16-class). Content width 390 with 20pt gutters. All screens dark.

### 1. Today

**Purpose:** answer "how am I, and what can I eat" in one glance.

Layout, top to bottom:

1. **Pinned date rail** (fixed, above the scroll view). 58pt top inset for the status bar, then a row with the selected date in Sora 600 17 (`Fri 24 Jul`) on the left and a mono 11 badge on the right — `TODAY` / `HISTORY` / `PLANNED` in brass. Below: 7–8 equal-width day cells, 5pt gaps, 14pt outer padding. Each cell: mono 11 weekday letter, Sora 15 date, 5pt state dot. Selected cell = `hairline` fill + 1px brass border, pill radius, brass letter, `text-primary` date. Future cells at 45% opacity. Bottom border `#1C1A14`. The rail sits **below** the iOS status bar in z-order.
2. **Adaptive statement.**
   - *Quiet:* surface card, radius 16, padding 14/16 — 7pt `optimal` dot, body 14.5 `#DCD4C6` ("Steady day. Targets unchanged."), mono 11 `WHY` right-aligned.
   - *Full:* raised card, radius 20, padding 18 — brass dot + mono 11 `ADJUSTED FOR YOU`, then Sora 600 18 (tracking −3%, line-height 1.32) with the observation-then-adjustment sentence, then two pills: brass "Sounds good" and outlined "Keep my targets". Tapping either collapses to the quiet line.
3. **Calorie hero** (raised, radius 28, padding 20, `box-sizing: border-box`). Header row: mono 11 label (`REMAINING TODAY` / `EATEN TODAY` / `OVER TARGET` in `needs-care`) and mono 11 `TARGET 2,500` right. Body row: 92pt ring (track `hairline` 10pt, progress brass 10pt round cap, `rotate(-90)`; in over-target the ring is `needs-care` and a second inner arc r=28, 5pt shows the overshoot) + numeral block: Sora 700 44 numeral, Hanken 14 unit (`kcal left` / `kcal eaten` / `kcal over`), Hanken 13.5 subline `1,340 of 2,500 · 54%` (**uncapped** percentage), mono 11 `TAP TO SWITCH` cue. Tapping the numeral block toggles the mode; tapping the card opens the detail screen. Footer: three macro columns, each mono 11 label (`PRO` / `CARB` / `FAT`) + Sora 13 `used/targetg` with the `/target` portion in Hanken `text-tertiary`, above a 6pt track/fill bar in the channel color. Bars clamp at 100%; the value text turns `needs-care-text` when over.
4. **Recorded workout** (surface, radius 20). Header: mono 11 `RECORDED` + mono 11 `APPLE HEALTH`. Row: 38pt rounded-12 `hairline` tile with a 1.8pt-stroke glyph, title 15/600, metadata 13 `text-tertiary`, right-aligned Sora 16 kcal + Hanken 11.5 unit. Divider, then the "Planned training & guided sessions" row with a `COMING SOON` mono-11 outlined chip.
5. **Logged today.** Section header: Sora 600 16 + mono 11 `N ENTRIES · N,NNN KCAL`. List (surface, radius 20, rows divided by 1px `border`): 36pt rounded-11 slot badge (`B` `L` `D` `S` in brass mono 11), title 14.5/600, `time · Ng protein` 12.5 `text-tertiary`, right Sora 16 kcal + 11.5 unit. Swipe-left to edit/delete (not built in the prototype), tap for detail.
6. **Bottom, fixed:** Undo toast (when present) → brass log pill → tab bar. Container has a `linear-gradient(to top, canvas 55%, transparent)` scrim and 20/20/30 padding.

**Log pill:** brass, radius pill, padding 13/22, plus glyph + `Log · 1,160 left` (Hanken 700 14.5, ink text). In over-target it becomes `hairline` fill with `border-strong` border, `#DCD4C6` text, label `Log · 180 over`.

**Tab bar:** surface, 1px `border`, radius 24, padding 11/14, four equal items: 21pt 1.8pt-stroke icon + mono 11 label (tracking 0.04em) — brass when active, `text-tertiary` when not.

**Undo toast:** `hairline` fill, `border-strong`, radius 14, padding 13/16 — body 14 `Logged <food> · <kcal> kcal` + brass 13.5/700 `Undo`. Auto-dismiss 4.2s; Undo removes the last entry.

### 2. Calorie detail (from the hero or the Trends energy card)

Back affordance (`← Today`, brass 15/600) + right-aligned Sora 16 title `Energy intake`. Range segmented control (surface pill, 4pt padding): Day / Week / Month / 6M, active = brass fill with ink text. **Scrub chart card** (surface, radius 20, `touch-action: none`): header shows Sora 700 32 value + Hanken 13.5 `kcal eaten` on the left and the mono 11 brass timestamp on the right — the readout lives in the header, never as a floating tooltip over the curve. Chart: 3 hairline gridlines, area fill `brass 0.2 → 0` vertical gradient, 3pt line with a horizontal gradient `optimal → good → brass` (cool → brass as cumulative load rises), vertical scrub line `text-primary` at 50% opacity, and a 5.5pt marker (surface fill, 3pt `text-primary` stroke). X labels in mono 11 `text-tertiary`. The cumulative series must be **derived from the logged entries** so its endpoint equals the day total. Below: two stat cards (7-day avg, protein avg) with a state-colored delta line, then `What contributed` — the day's entries with slot letter, name, and Sora kcal.

### 3. Log sheet (from the pill)

Modal over a 55% scrim, sheet `#131109`, top radius 28, `border-raised` top border, 14/30 padding. Grabber 38×4 `border-strong`. Header: Sora 700 20 `Log` + brass 14.5/600 `Close`. Search field (fill `#1C1A13`, 1px `hairline`, pill) with a magnifier glyph and placeholder `Search 214 foods` — **the keyboard does not open on entry**. Mode row of four equal chips, radius 10: Recents (active, brass fill) · Scan · Quick add · Photo. Section label: mono 11 `LIKELY NOW — DINNER` + 12 hint `tap to log at last portion`. Recents list: rows (fill `#1C1A13`, 1px `hairline`, radius 14, padding 13/15) with a 34pt slot tile, title 14.5/600, `portion` 12.5 `text-tertiary`, right Sora 15.5 kcal. **One tap logs at the last-used portion**, closes the sheet, and shows the Undo toast. Last row: dashed `New food — set portion` → portion screen.

### 4. Portion screen (new food, or explicit adjust)

Full screen `canvas`, 58pt top inset. `← Back` brass + mono 11 `NEW FOOD`. Sora 700 24 food name. Portion card (surface, radius 20): mono 11 `PORTION` + brass 13 unit name; a stepper row — 46pt outlined circle minus, Sora 700 40 amount + Hanken 15 unit, 46pt brass circle plus; three unit chips (radius 8) with the active one in `brass-highlight` with ink text. **Preview card** (raised, radius 20): mono 11 brass `AFTER LOGGING`, Sora 700 30 remaining-after value + `kcal left today`, and the three macro deltas in their channel colors. Footer: brass pill `Log 370 kcal` (flex) + outlined `Save only`.

### 5. Trends

Sora 700 24 `Trends` + mono 11 `PINNED`. Range segmented control (Week / Month / 6M). Then pinned metric cards (surface, radius 20, padding 16/18): title 14.5/600 with either a mono 11 qualifier or a state-colored status on the right; body row with Sora 700 26 value + unit and a 160×44 sparkline right-aligned — line charts use 2.2pt round-cap polylines in the metric's color (energy = brass, protein = optimal, weight = rest); sleep uses 12pt-wide rounded bars with missing nights in `hairline`. Cards: Energy intake (→ calorie detail), Protein, Weight, Sleep, Steps. Last row exposes `EDIT PINS`.

### 6. Plan

Sora 700 24 `Plan`.

1. **Goal card** (raised, radius 20): mono 11 brass `GOAL`, Sora 700 30 `−1.5` + `lb per week`, a 4-up rate selector (−0.5 / −1.0 / −1.5 / −2.0; active brass with ink text, others outlined), and a 13 `text-tertiary` projection line ("178.4 lb now → 168 lb by 3 Oct at this rate. Fond will slow the rate on weeks with poor sleep or heavy training.").
2. **Targets list** (surface, radius 20, divided rows): Daily calories 2,500 · Protein floor 165 g · Carbs/fat split 260/70 g · Never go below 1,800 kcal. Label Hanken 14.5, value Sora 14.5/600 right.
3. **Windows** (mono 11 section label): Eating window 8:00a–8:00p · Weigh-in Daily 7:00a · Protein per meal ≥ 35 g.
4. **Adaptation rules**: toggle rows — "Adjust after poor sleep" (on), "Credit training burn" (off), "Ease up after a rough day" (on). Toggle: 44×27 pill, brass when on with a 21pt ink knob; `hairline` when off with a `text-tertiary` knob.
5. Dashed `Meal & training scheduling` row with `COMING SOON`.

### 7. Library

Sora 700 24 `Library`. Search field (surface, pill). Content list: Foods (214) · Saved meals (18) · Recipes `SOON` · Kitchen inventory `SOON` · Workout library `SOON` — available rows use `text-primary` with a count and a `›` chevron; unavailable rows use `text-tertiary` with an outlined mono-11 `SOON` chip. `REFERENCE` section: Body & health data (178.4 lb) · Integrations (Apple Health, in `optimal`) · Preferences.

### 8. Today — rough day (state reference)

Same layout with every adaptive/warning state visible: full adaptive card ("5h 40m of sleep and a hard session yesterday — we trimmed 180 kcal, moved 15g to protein, and pushed today's run to tomorrow."), over-target hero (coral ring + overshoot arc, `180 kcal over`, `2,500 of 2,320 · 108%`, one line of context, carbs value and bar coral), a "What's driving today" contributors card (Sleep debt = Needs care, Training load = Watch, Protein intake = Optimal; 4pt bars), a recorded strength session, five logged entries, and the neutral log pill.

## Interactions & behavior

| Trigger | Result |
| --- | --- |
| Tap tab | Switch root screen; active tab icon + label turn brass. Today stays active while a Today-owned detail screen is open. |
| Tap day cell | Select that date; heading and badge update (`TODAY` / `HISTORY` / `PLANNED`); content re-renders for that date. Drag the rail horizontally to scan; lazy-load further back. |
| Tap hero numeral | Toggle remaining ↔ consumed (persisted). Must not propagate to the card tap. |
| Tap hero card | Open calorie detail. |
| Tap "Sounds good" / "Keep my targets" | Collapse adaptive card to the one-line receipt. "Keep my targets" also reverts the adjustment. |
| Tap log pill | Open the log sheet (modal, 260ms). Long-press → log-type menu (food / water / workout / weight / note). |
| Tap a recent | Log at last-used portion, dismiss sheet, show Undo toast for 4.2s; hero, macro bars, entry count, pill label, and the detail chart all update. |
| Tap Undo | Remove the last entry, dismiss the toast. |
| Tap "New food" | Portion screen. `Log <n> kcal` logs and returns to Today with the toast; `Save only` saves to Library without logging. |
| Drag on the detail chart | Scrub: marker + header readout + timestamp follow the finger 1:1, snapping to data points with a haptic tick. |
| Crossing the target | Hero label → `OVER TARGET`, numeral and ring → `needs-care`, inner overshoot arc appears, card border → `over-border`, percentage exceeds 100%, pill → neutral `Log · N over`, and any macro past its target turns `needs-care-text`. |

Not built in the prototype, expected in the app: swipe-to-edit/delete on log rows, the rail's collapsed headline stat once the hero scrolls out of view, pull-to-refresh from HealthKit, and Week/Month/6M ranges on the detail chart.

## State

| State | Type | Notes |
| --- | --- | --- |
| `selectedDate` | date | drives every card on Today; today by default |
| `heroMode` | `remaining` \| `consumed` | persisted |
| `adaptiveAcknowledged` | bool per day | collapses the adaptive card |
| `entries[]` | `{slot, name, time, kcal, protein, carbs, fat}` | source of truth for hero, macro bars, list, chart, pill |
| `lastLoggedEntry` | entry \| null | backs Undo (4.2s window) |
| `scrubIndex` | int | detail chart marker |
| `range` | `day` \| `week` \| `month` \| `6m` | detail + Trends |
| `targets` | `{kcal, protein, carbs, fat}` | base values from Plan, mutated by adaptation |
| `adaptation` | `{delta, reason, accepted}` | drives the adaptive card copy and the target deltas |

Derived, never stored: totals, remaining, percentages, bar widths, the cumulative chart series, the pill label.

Data sources: **Apple Health** — weight, sleep, steps, heart rate, recorded workouts, active energy. **Fond** — food entries, targets, adaptation decisions, library, plan.

## Assets

No image assets. All glyphs are inline SVG at 1.8pt stroke, round caps, no fills (21pt in the tab bar, 16–20pt inline). Fonts are Google Fonts: **Sora**, **Hanken Grotesk**, **DM Mono** — bundle them in the app rather than loading remotely.

The Fond mark is the "Tidemark": a brass ring (r=52, 9pt stroke on a 120 viewBox) with a ~2.5-cycle sine wave filling the lower half of a circular clip (r=44), mid weight. Wordmark is **Sora Bold**, tracking −4.5% to −5%. Mark file: `Fond Logo Explorations.dc.html` (brass `#D2A132`; icon = brass on ink; light surfaces invert the mark to ink and keep brass as accent — never gold on white).

## Files

| File | Contents |
| --- | --- |
| `Fond App Shell.dc.html` | The app shell: interactive Today / calorie detail / log sheet / portion / Trends / Plan / Library, plus the rough-day state reference. Open in a browser; the left phone is interactive. |
| `Fond Design System.dc.html` | Foundations and signature components at 390pt: color, type, space/radius/elevation, date rail, scrub chart, hero tile, quick actions, log rows, contributor rows, controls, tab bar, voice & motion rules. |
| `Fond Logo Explorations.dc.html` | Final mark: primary lockup, brass steps, app icons dark + light inversion. |
| `ios-frame.jsx` | Device bezel/status bar used by the prototype only — not part of the app. |

The `.dc.html` files are self-contained; open them directly in a browser (they need network access for Google Fonts).

---

_Imported 2026-07-24 from the Claude Design project `Fond wellness app logo concepts` (`458bae1e-0aa7-4c7c-978c-e45088fd80a1`). Reference only — nothing here is wired into the app yet. `support.js` is the prototype's generated `dc-runtime`; the `.dc.html` files load it from `./support.js`, so keep the directory flat._
