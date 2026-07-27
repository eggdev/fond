---
title: "refactor: Rebuild the Fond UI on the brass-on-dark design system"
type: refactor
status: active
date: 2026-07-24
deepened: 2026-07-24
---

# refactor: Rebuild the Fond UI on the brass-on-dark design system

## Summary

Replace Fond's entire presentation layer with the design system in `docs/design/fond-calorie-macro/`: a dark-only, brass-accented token set, three bundled typefaces, and a four-tab information architecture (Today · Trends · Plan · Library). Every behavior seam stays exactly where it is — Apple Health sync, photo capture, describe-a-meal, barcode lookup, and the analysis → confirm → persist chain keep their current logic and their current store and view-model interfaces. Only what is drawn changes, plus a small HealthKit extension so the new surfaces have real data behind them instead of empty shells.

---

## Problem Frame

The app today wears an "editorial" identity: a light/dark adaptive paper-and-moss palette, serif titles, hairline rules, and an `EditorialScaffold` that every screen scrolls inside. It works, but it is not the product Fond is becoming. The design handoff replaces it wholesale with a dark, brass, data-dense system built around a calorie hero, a date rail, and a floating log affordance.

The rework is a re-skin in intent but not in blast radius. Three things make it structural rather than cosmetic:

1. **The tab set changes.** Today · History · Trends becomes Today · Trends · Plan · Library. History stops being a destination and its content moves into Today's date rail. Two of the four tabs have no existing counterpart at all.
2. **Settings stops being a sheet.** The gear button and its modal dissolve; goal and target content moves to Plan, and export, reset, integrations, and preferences move to Library.
3. **Some surfaces have no data behind them.** The design's Steps card and recorded-workout card need HealthKit data the app does not capture. Steps are not read at all, and workouts are read but only their duration is persisted.

The constraint that shapes everything: the behavior underneath is good and stays. `MealStore`, `TargetStore`, `HealthStore`, `SettingsStore`, `RecipeStore`, `MealCaptureLifecycle`, `AnalyzerClient`, `HealthKitClient`, `CoachEngine`, and `TargetEngine` are not being redesigned. The view models keep their public surfaces. This is a rebuild of the views that sit on top of them.

---

## Requirements

**Visual system**

- R1. A single dark-only token layer carries the design's color, type, space, radius, and elevation values. No light-mode variants remain.
- R2. Sora, Hanken Grotesk, and DM Mono ship inside the app bundle, registered through the generated project so the registration survives a regenerate.
- R3. Numerals render in Sora with tabular figures; a changing number never shifts layout.
- R4. Semantic state colors (`optimal`, `good`, `watch`, `needs-care`, `rest`) are used for state only, never decoration. Macro channel hues are fixed: protein `#43B39B`, carbs `#D2A132`, fat `#D97A5C`.
- R5. Every tappable element is at least 44×44pt, and the app remains usable at accessibility Dynamic Type sizes.

**Information architecture**

- R6. The app presents four tabs — Today, Trends, Plan, Library — on the system tab bar.
- R7. A floating log affordance sits above the tab bar and carries contextual copy reflecting remaining or over-target calories.
- R8. Today's date rail selects any past day, today, or up to three days forward, and every card on Today re-renders for the selected day.
- R9. Marking a day complete for calibration remains reachable and continues to drive `MealStore.setDayComplete` and the calibration eligibility path.
- R10. Goal pace, calorie and protein targets, and unit preference are reachable from Plan. Export, reset, image-retention policy, Apple Health status, and saved meals are reachable from Library.

**Behavior preservation**

- R11. Photo capture, describe-a-meal, barcode scan, nutrition-label capture, and manual entry all remain reachable and continue to produce confirmed meals through their existing lifecycle.
- R12. The analysis recovery path on launch, the midnight rollover loop, and the scene-phase health refresh continue to work unchanged.
- R13. Existing accessibility identifiers survive the rework so the automated journey coverage keeps its grip on the app.

**Data**

- R14. Daily step totals are imported from HealthKit and surfaced on Trends.
- R15. Recorded workouts carry an activity type and an energy figure, so Today's workout card can name the session and show its kcal.

---

## Key Technical Decisions

- **Deployment target moves from iOS 18.0 to iOS 26.0.** The floating log pill is `tabViewBottomAccessory`, which is iOS 26-only. Fond is a single-user personal app and the build already uses the iOS 26.5 SDK under Xcode 26.6; raising the floor removes an availability fork and a hand-built fallback that would otherwise exist purely to serve OS versions this install will never run.

- **Keep the system tab bar and its Liquid Glass treatment.** The design specifies a surface-filled tab bar card with a 24pt radius and brass active items. Reproducing that requires a custom tab container, which means owning selection state, accessibility, badges, and deep links by hand. Brass survives as the tab tint; the rounded-card treatment does not. This is a knowing deviation from the mock in exchange for not maintaining a parallel tab implementation.

- **Fonts register through `project.yml`, not `Fond/Resources/Info.plist`.** XcodeGen generates the plist from `project.yml`'s `info.properties`; a hand-edited `UIAppFonts` key is destroyed on the next generate. The font files live under `Fond/` so the existing `sources: [Fond]` glob picks them up without a target-membership edit.

- **Dark-only by removing the light branch, not by forcing a color scheme.** `AppPalette.adaptive(light:dark:)` disappears rather than having both arms set to the same value. Forcing `.preferredColorScheme(.dark)` over a still-adaptive palette would leave dead light values in the source and invite drift.

- **Meal slot (B/L/D/S) is derived from `Meal.consumedAt`, not persisted.** `MealOccasion` exists in `Fond/Features/Capture/CaptureView.swift` but only as free-text evidence passed to the analyzer — it never reaches the `meals` table. Deriving the badge from the consumption hour gives every existing meal a slot with no migration and no backfill. The cost is that a 10pm lunch is labelled a snack, which is acceptable for a badge.

- **Step count is a new `HealthMetric` case; workout enrichment needs a schema migration.** `HealthObservation` is a scalar row, so steps drop straight in as a new metric with a `count` unit and no schema change. Workouts cannot — activity type is not a number. A nullable `subtype` text column on `healthObservations` (mirroring the `v2-health-source-device` migration precedent) carries the activity type, and a paired `workoutEnergy` metric carries kcal.

- **Dynamic Type wins over pixel-exact type sizes.** The handoff calls for pixel-accurate recreation at a 390pt content width with fixed pt sizes. The repo already treats accessibility sizing as a tested contract — `Fond/Features/Onboarding/OnboardingView.swift` branches on `dynamicTypeSize.isAccessibilitySize`, and there is a dedicated XXXL onboarding test. Spec sizes become the `.large` baseline of a scaled type ramp rather than hard-coded constants.

- **The design's food catalog and portion screen are not built.** They assume a saved-foods library with per-food portion memory that Fond has no model for. The log sheet's four modes are re-mapped onto capabilities that exist today: Photo, Describe, Scan, and Quick add, with saved recipes standing in for the recents list.

- **The date rail needs a bounded history query; `historySnapshot()` is not it.** `MealStore.fetchHistorySnapshot` selects every day holding a confirmed meal or a completeness record, then fetches every meal and computes a macro summary for each. Driving the rail's per-day state dots through it would pull the entire history into every Today render and grow linearly forever. U7 adds a windowed query returning day-level totals and completeness for a date range, and leaves `historySnapshot()` to the calibration path that genuinely needs every complete day.

- **`HistoryViewModel` outlives `HistoryView`.** It owns day completeness and the calibration-eligible day list — whole-history concerns that survive the screen's removal and already carry test coverage. Folding them into `TodayViewModel` would push a history-wide concern into a single-day model and throw away working tests. The view model stays as the history-scoped source the rail reads; only the view is deleted.

---

## High-Level Technical Design

### Information architecture remap

Every existing destination has a home in the new shell. Nothing is dropped; two things move.

```mermaid
flowchart TB
  subgraph OLD["Today"]
    OT["Today tab"]
    OH["History tab"]
    ORe["Trends tab"]
    OS["Settings sheet (gear)"]
  end

  subgraph NEW["After"]
    NT["Today tab"]
    NR["Trends tab"]
    NP["Plan tab"]
    NL["Library tab"]
  end

  OT --> NT
  OH -->|"day selection"| NT
  OH -->|"mark day complete"| NT
  ORe --> NR
  OS -->|"goal pace, targets, units"| NP
  OS -->|"export, reset, image policy, Health status"| NL
```

### Layering and preserved seams

The rework adds a token and component layer, rebuilds the view layer on top of it, and leaves everything below the view-model line untouched. The dashed boundary is the contract this plan does not cross.

```mermaid
flowchart TB
  subgraph REBUILT["Rebuilt"]
    TOK["Token layer: color, type, space, radius"]
    CMP["Component primitives"]
    SCR["Screens: Today, Trends, Plan, Library, sheets"]
    TOK --> CMP --> SCR
  end

  subgraph EXTENDED["Extended"]
    HK["HealthKit client: steps, workout type and energy"]
  end

  subgraph PRESERVED["Preserved contract"]
    VM["View models: Today, Trends, History, Settings, Analysis, MealEditor"]
    ST["Stores: Meal, Target, Health, Settings, Recipe"]
    LC["MealCaptureLifecycle and AnalyzerClient"]
    EN["CoachEngine and TargetEngine"]
  end

  SCR -.->|"binds to, does not change"| VM
  VM --> ST
  VM --> LC
  VM --> EN
  HK --> ST
```

### Calorie hero states

The hero has three display states and one persisted user toggle. Over-target is derived, not chosen, and it overrides the label and coloring while leaving the toggle intact.

```mermaid
stateDiagram-v2
  [*] --> Remaining
  Remaining --> Consumed: tap numeral
  Consumed --> Remaining: tap numeral
  Remaining --> OverTarget: logged exceeds target
  Consumed --> OverTarget: logged exceeds target
  OverTarget --> Remaining: entry removed or target raised
  note right of OverTarget
    Coral ring plus overshoot arc,
    uncapped percentage,
    neutral log pill
  end note
```

---

## Output Structure

The design layer grows from four loose components into a structured token and component set. Per-unit file lists remain authoritative; this shows the intended shape.

```text
Fond/
  Design/
    Tokens/
      FondColor.swift          brass, surfaces, ink, semantic state, macro channels
      FondTypography.swift     Sora / Hanken / DM Mono roles, tabular numerals
      FondMetrics.swift        spacing scale, radii, elevation, tap target
      FondMotion.swift         durations and curves
    Components/
      FondCard.swift           surface / raised card with border treatment
      MicroLabel.swift         DM Mono uppercase label
      Chip.swift               pill and rounded chips, SOON / COMING SOON variants
      MacroBar.swift           channel-colored track and fill
      SlotBadge.swift          B / L / D / S tile
      SectionHeader.swift      Sora heading plus mono metadata
      FondToggle.swift         brass pill toggle
      RangeSelector.swift      Day / Week / Month / 6M segmented control
      StatRow.swift            divided list row, label plus value
    Charts/
      CalorieRing.swift        progress ring with overshoot arc
      Sparkline.swift          line and bar sparklines
      ScrubChart.swift         scrubbable cumulative chart
  Resources/
    Fonts/                     bundled .ttf files
```

---

## Implementation Units

### Phase 1 — Foundation

#### U1. Raise the deployment target and bundle the typefaces

- **Goal:** iOS 26 baseline, with Sora, Hanken Grotesk, and DM Mono available to SwiftUI and surviving project regeneration.
- **Requirements:** R2
- **Dependencies:** none
- **Files:**
  - `project.yml` — bump `options.deploymentTarget.iOS` to `"26.0"`; add `UIAppFonts` to the `Fond` target's `info.properties`
  - `Fond/Resources/Fonts/` — new directory holding the font files
  - `Fond/Resources/Info.plist` — regenerated output, not hand-edited
  - `FondTests/Design/FontRegistrationTests.swift` — new
- **Approach:** Add only the weights the spec actually uses so the bundle does not carry idle faces: Sora 600 and 700, Hanken Grotesk 400 and 600 (700 for the log pill label), DM Mono 400 and 500. Font files live under `Fond/` so the existing `sources: [Fond]` glob in `project.yml` gives them target membership with no explicit resource entry. Confirm the PostScript names after adding the files — the family name and the PostScript name differ for several Google Fonts, and `UIAppFonts` takes filenames while `Font.custom` takes PostScript names.
- **Patterns to follow:** `project.yml:38-50` already carries `info.properties` entries; add `UIAppFonts` alongside them.
- **Test scenarios:**
  - A unit test asserts each PostScript name the typography layer will request resolves to a non-fallback font at runtime, so a mis-registered face fails loudly rather than silently rendering as San Francisco.
  - Regenerating the project reproduces `UIAppFonts` in `Fond/Resources/Info.plist`.
- **Verification:** The app builds against iOS 26, and a scratch view rendering each requested face visibly differs from the system font.

#### U2. Replace the palette with the dark-only brass token set

- **Goal:** One token surface carrying the design's colors, spacing, radii, and elevation, with no light-mode branch.
- **Requirements:** R1, R4
- **Dependencies:** U1
- **Files:**
  - `Fond/Design/Tokens/FondColor.swift` — new
  - `Fond/Design/Tokens/FondMetrics.swift` — new
  - `Fond/Design/Tokens/FondMotion.swift` — new
  - `Fond/Design/FondTheme.swift` — left in place this unit; `AppPalette` and the `adaptive` helper are removed in U16
  - `FondTests/Design/TokenTests.swift` — new
- **Approach:** Model the token names on the handoff so a reader can diff the code against the spec table: canvas, surface, raised, hairline, border, border-raised, border-strong, the four text tones, brass and its two variants, the five semantic states, the two over-target tones, and the three macro channels. Spacing is the 4pt scale (4·8·12·16·24·32·48) plus the named screen gutter of 20 and section gap of 28. Radii are 8 / 14 / 20 / 24 / 28 / pill. Keep `minimumTapTarget` at 44. This unit adds the new tokens; it does not delete `AppPalette`, because every screen still references it until its own unit lands. `AppPalette` and the rest of the editorial layer are removed in U16, once the last call site is gone.
- **Patterns to follow:** Existing enum-namespace shape in `Fond/Design/FondTheme.swift:4-21`.
- **Test scenarios:**
  - Macro channel colors resolve to the exact spec hex values, guarding against a channel being reassigned during a later refactor.
  - The token type exposes no light-variant API surface.
  - Every semantic state token is distinct from every other, catching a copy-paste duplication between `watch` and `brass` (they share a hex but carry different meaning and must remain separately named).
- **Verification:** A token gallery preview renders every color against canvas and surface, and the text tones remain legible against both.

#### U3. Add the typography layer

- **Goal:** Named type roles matching the spec, with tabular numerals and Dynamic Type scaling.
- **Requirements:** R3, R5
- **Dependencies:** U1, U2
- **Files:**
  - `Fond/Design/Tokens/FondTypography.swift` — new
  - `Fond/Design/FondTheme.swift` — left in place this unit; `editorialTitle()` and `editorialBody()` are removed in U16
  - `FondTests/Design/TypographyTests.swift` — new
- **Approach:** Expose the roles the spec names — metric, title, section heading, row title, body, metadata, micro label — each pinned to its family, weight, tracking, and baseline size, and each relative to a Dynamic Type text style so accessibility sizes scale it. Numeral-bearing roles carry `.monospacedDigit()`. Units render in Hanken at 40–50% of the numeral size and never in Sora. Enforce the spec's floors: body no smaller than 14, secondary metadata 12.5, unit suffixes 11.5, micro labels never below 11.
- **Patterns to follow:** `@ScaledMetric` usage in `Fond/Features/Today/TodayView.swift:9`.
- **Test scenarios:**
  - Each numeral role reports a monospaced-digit font, so a changing hero value cannot shift layout.
  - Rendering a metric role at `.large` and at `.accessibility5` yields different point sizes — proving the ramp scales rather than being hard-coded.
  - Micro-label role never resolves below 11pt at the smallest Dynamic Type size.
- **Verification:** A type-specimen preview at `.large` and `.accessibility5` shows every role legible and non-clipping.

#### U4. Build the shared component primitives

- **Goal:** The reusable pieces every screen composes from, so screen units assemble rather than reinvent.
- **Requirements:** R1, R4, R5
- **Dependencies:** U2, U3
- **Files:**
  - `Fond/Design/Components/FondCard.swift`, `MicroLabel.swift`, `Chip.swift`, `MacroBar.swift`, `SlotBadge.swift`, `SectionHeader.swift`, `FondToggle.swift`, `RangeSelector.swift`, `StatRow.swift` — new
  - `Fond/Design/Components/ConfidenceBadge.swift` — restyle onto the new tokens
  - `Fond/Design/Components/PrimaryActionButton.swift` — restyle to the brass pill and outlined variants
  - `Fond/Design/Components/EditorialCard.swift`, `MetricRow.swift` — superseded by `FondCard` and `StatRow`; removed once call sites move in U16
  - `FondTests/Design/ComponentTests.swift` — new
- **Approach:** `FondCard` takes a surface level (surface or raised) and derives fill, border, and radius from it. `MacroBar` clamps its fill at 100% while letting the caller show an over-target value tone above it — the clamp is the component's job, the tone is the caller's. `SlotBadge` takes a slot enum, not a raw string. `FondToggle` is the 44×27 brass pill with a 21pt knob and must expose the standard toggle accessibility traits rather than reading as a button.
- **Patterns to follow:** Existing component shape and accessibility handling in `Fond/Design/Components/MetricRow.swift:25` (`accessibilityElement(children: .combine)`).
- **Test scenarios:**
  - `MacroBar` fill clamps at 100% when the value exceeds the target, and renders proportionally below it.
  - `MacroBar` with a zero or nil target does not divide by zero or render an infinite width.
  - `SlotBadge` renders the correct letter for each slot case.
  - `FondToggle` exposes toggle semantics and an on/off accessibility value.
  - Every interactive primitive reports a frame of at least 44×44.
- **Verification:** A component gallery preview shows each primitive in its normal, selected, disabled, and over-target states where applicable.

### Phase 2 — Data behind the new surfaces

#### U5. Import step counts and enrich recorded workouts

- **Goal:** Trends' Steps card and Today's recorded-workout card have real data, with the workout card able to name the activity and show its energy.
- **Requirements:** R14, R15
- **Dependencies:** U1
- **Files:**
  - `Fond/Domain/HealthObservation.swift` — add `stepCount` and `workoutEnergy` metric cases with canonical units; add a nullable `subtype`
  - `Fond/Health/HealthKitClient.swift` — map the new metrics to `HKQuantityTypeIdentifier.stepCount` and `.activeEnergyBurned` scoped to the workout; capture `HKWorkout.workoutActivityType`
  - `Fond/Health/HealthAggregator.swift` — surface daily step totals and per-workout rows
  - `Fond/Stores/HealthStore.swift` — persist and read `subtype`
  - `Fond/Database/Migrations.swift` — new `v9` migration adding the nullable column
  - `FondTests/Database/HealthSubtypeMigrationTests.swift` — new, mirroring `RecipeMigrationTests.swift`
  - `FondTests/Stores/HealthStoreTests.swift` — new
  - `FondTests/Health/HealthAggregatorTests.swift` — extend for steps and workout energy
- **Approach:** Steps need no schema change; they are a scalar with a `count` unit and flow through the existing anchored-query path with the other quantity types. Workouts do need one: add a nullable `subtype` text column to `healthObservations` following the `v2-health-source-device` precedent, and write the activity type into it on `workout` rows. Energy per workout becomes a separate `workoutEnergy` observation sharing the workout's start and end timestamps, which keeps `HealthObservation` scalar rather than turning it into a variant record. Existing rows keep a null subtype and must not fail validation. Read authorization already covers `workoutType()`; step count is a new type in the read set, so a user who authorized before this ships will need the new type requested — treat an unauthorized step type as absent data, not an error.
- **Patterns to follow:** The metric switch in `Fond/Health/HealthKitClient.swift:298-317`, and the migration shape at `Fond/Database/Migrations.swift:82-86`.
- **Test scenarios:**
  - The `v9` migration applied to a database holding existing health observations leaves every row intact with a null subtype.
  - A step-count sample round-trips through the store and aggregates into a daily total.
  - A workout sample produces both a duration observation and an energy observation sharing start and end timestamps, with the activity type on the duration row's subtype.
  - A workout whose energy HealthKit does not provide yields a duration observation and no energy observation, rather than an energy observation of zero — the card must be able to tell "no data" from "burned nothing".
  - An observation with a null subtype passes store validation, so pre-migration rows stay readable.
  - Step data with the type unauthorized surfaces as absent rather than throwing.
- **Verification:** A device or simulator with seeded Health data shows a non-zero daily step total and a named workout with a kcal figure through the store layer.

### Phase 3 — Shell and Today

#### U6. Rebuild the app shell on four tabs

- **Goal:** Dark four-tab shell with the floating log affordance and the undo toast, preserving every presentation and lifecycle behavior the current shell owns.
- **Requirements:** R6, R7, R12
- **Dependencies:** U4
- **Files:**
  - `Fond/App/MainTabView.swift` — rebuild
  - `Fond/App/FondApp.swift` — force dark appearance
  - `Fond/Design/Components/LogPill.swift`, `UndoToast.swift` — new
  - `FondUITests/FondUITests.swift` — extend for four-tab navigation and the log pill
  - `FondTests/Features/TodayViewModelTests.swift` — extend for the pill label derivation
- **Approach:** Move to the iOS 26 `Tab` builder syntax with four tabs and a brass tint on a dark background. The log pill becomes a `tabViewBottomAccessory` and must not carry its own opaque background or glass effect — the system supplies the material, and stacking a second one produces nested-glass artifacts. The pill's label is derived from the same remaining or over-target figure the hero shows, and it flips to the neutral treatment when over. The undo toast is a transient overlay above the accessory with a 4.2s auto-dismiss. Long-press on the pill opens the log-type menu; only the food path is wired in this rework and the rest are deferred. Every lifecycle behavior in the current shell survives verbatim: the launch-time analysis recovery, the scene-phase activation, the midnight rollover loop, and the health refresh cadence. Sheet and cover presentations keep their existing item-binding shape so the capture and editor flows are re-parented rather than rewritten.
- **Patterns to follow:** The lifecycle blocks at `Fond/App/MainTabView.swift:150-183` move across unchanged. Sheet and cover bindings at `:103-149` keep their structure.
- **Test scenarios:**
  - All four tabs are reachable and each shows its root screen.
  - The log pill label reflects remaining calories, and switches to the over-target wording and neutral styling once logged exceeds target.
  - Logging a meal surfaces the undo toast; undo removes the entry and the hero, macro bars, entry count, and pill label all fall back.
  - The undo toast auto-dismisses after its window without removing the entry.
  - Backgrounding and foregrounding the app still triggers the health refresh and the day rollover.
  - Launching with a recoverable pending analysis still presents the capture flow.
  - The tab bar and accessory render correctly at accessibility Dynamic Type sizes without clipping the pill label.
- **Verification:** Run the app; move between all four tabs, log a meal, undo it, cross the target and confirm the pill flips, then background and foreground the app and confirm data refreshes.

#### U7. Today: date rail and day selection

- **Goal:** A pinned date rail that selects any day and re-renders Today for it, absorbing what the History tab did.
- **Requirements:** R8, R9
- **Dependencies:** U6
- **Files:**
  - `Fond/Features/Today/DateRail.swift` — new
  - `Fond/Features/Today/TodayViewModel.swift` — add day selection alongside the existing rollover path
  - `Fond/Stores/MealStore.swift` — add a windowed day-summary query for the rail
  - `Fond/Features/History/HistoryViewModel.swift` — retained as the source for day completeness and per-day totals
  - `Fond/Features/History/HistoryView.swift` — removed
  - `FondTests/Stores/MealStoreTests.swift` — extend for the windowed query
  - `FondTests/Features/TodayViewModelTests.swift` — extend for day selection and rollover guarding
  - `FondTests/Features/HistoryViewModelTests.swift` — retained; completeness coverage outlives the screen
- **Approach:** The rail is fixed above the scroll view, not inside it. It shows the selected date, a `TODAY` / `HISTORY` / `PLANNED` badge, and a lazily windowed strip of day cells — unbounded backwards, three days forward. `TodayViewModel` already loads a single `localDay` via `MealStore.daySnapshot(on:)` and already has a `rollover(to:)` path; selection is the same load with a different trigger, so the change is a selection setter and a guard that automatic midnight rollover does not yank the user off a day they deliberately selected. Past days are read-only except for editing an entry; future days show plan values with no entries. Day-complete marking moves onto the rail's day context so `MealStore.setDayComplete` and the calibration eligibility path keep their caller.
- **Patterns to follow:** `Fond/Features/Today/TodayViewModel.swift:106-131` for the load-and-apply shape; `Fond/Features/History/HistoryViewModel.swift:69-83` for the completeness call.
- **Test scenarios:**
  - Selecting a past day loads that day's meals, totals, and target rather than today's.
  - Selecting a future day shows planned targets and no logged entries.
  - The badge reads `TODAY`, `HISTORY`, or `PLANNED` matching the selection.
  - Midnight rollover while a past day is selected does not move the selection, but rollover while today is selected does advance it.
  - Marking a day complete from the rail persists and is reflected in calibration eligibility.
  - Scrolling far back lazily loads earlier days without loading the entire history at once.
  - A day with no meals renders an empty state rather than a zeroed hero that reads as a logged fast.
- **Verification:** Scroll back several weeks, confirm days with known meals show their real totals, mark one complete, and confirm it persists across an app restart.

#### U8. Today: adaptive statement, calorie hero, and macro bars

- **Goal:** The centrepiece of the design — the coach statement, the ring-and-numeral hero with its persisted mode toggle, and three macro bars.
- **Requirements:** R3, R4, R8
- **Dependencies:** U7
- **Files:**
  - `Fond/Features/Today/TodayView.swift` — rebuild
  - `Fond/Features/Today/AdaptiveStatementCard.swift` — new
  - `Fond/Features/Today/CalorieHero.swift` — new
  - `Fond/Design/Charts/CalorieRing.swift` — new
  - `Fond/Features/Today/TodayViewModel.swift` — add the persisted hero mode
  - `Fond/Features/Today/TargetExplanationView.swift` — restyle, keeping its identifiers
  - `FondTests/Features/TodayViewModelTests.swift` — extend for hero mode persistence and over-target derivation
- **Approach:** The adaptive statement renders `CoachGuidance.messages` in two forms — the quiet one-liner and the full raised card with the acknowledge and revert actions — with acknowledgement held per day. There is no dismiss affordance; the design is explicit that adjustments are reversible, not dismissible. The hero's percentage is uncapped by design, so 108% must render rather than clamp. Over-target is derived from logged versus target and drives the label, ring color, overshoot arc, card border, and the coloring of any macro past its own target. The mode toggle persists through `SettingsStore`, which already stores arbitrary codable values by key. The numeral tap toggles mode and the card tap opens the detail screen, so the numeral's gesture must not propagate.
- **Patterns to follow:** Existing guidance rendering in `Fond/Features/Today/TodayView.swift:62-94`; `SettingsStore.set(_:for:)` for the persisted toggle.
- **Test scenarios:**
  - Tapping the numeral switches remaining to consumed and back, and the choice survives an app restart.
  - Tapping the numeral does not open the detail screen; tapping elsewhere on the card does.
  - Crossing the target flips the label to over-target, colors the ring and numeral with the needs-care tone, shows the overshoot arc, and switches the card border.
  - The percentage exceeds 100% when over target rather than clamping.
  - A macro past its target renders in the over-target text tone while its bar stays clamped at full.
  - Acknowledging the adaptive card collapses it to the one-line receipt for that day only; the next day presents fresh.
  - Keeping current targets both collapses the card and reverts the adjustment.
  - A day with no coach guidance renders without an empty adaptive card.
  - The hero remains legible and uncropped at accessibility Dynamic Type sizes.
- **Verification:** Log meals past the target on a scratch day and watch the label, ring, arc, percentage, macro tone, and pill all change together.

#### U9. Today: recorded workout and logged entries

- **Goal:** The Apple Health workout card and the chronological entry list with swipe actions.
- **Requirements:** R8, R11, R15
- **Dependencies:** U5, U8
- **Files:**
  - `Fond/Features/Today/RecordedWorkoutCard.swift` — new
  - `Fond/Features/Today/LoggedEntriesList.swift` — new
  - `Fond/Features/Today/TodayViewModel.swift` — expose the selected day's workouts
  - `FondTests/Features/TodayViewModelTests.swift` — extend for workout exposure and slot derivation
  - `FondUITests/DeterministicJourneyUITests.swift` — extend for swipe-to-delete
- **Approach:** The workout card reads the enriched observations from U5 and shows the activity name, duration and time metadata, and the energy figure, attributed to Apple Health. A day with no recorded workout hides the card rather than showing an empty one. The planned-training row sits below a divider with a `COMING SOON` chip and is inert. The entries list is chronological with a derived slot badge, and each row carries swipe-to-edit and swipe-to-delete — behavior the current UI reaches only through tap and a separate History screen, and which the handoff calls out as expected in the app. Delete routes through the same confirmation path History used, because deletion is destructive and the swipe gesture is easier to trigger by accident than a button.
- **Patterns to follow:** Row and macro formatting in `Fond/Features/Today/TodayView.swift:279-331`; the deletion confirmation flow in `Fond/Features/History/HistoryView.swift:43-66`.
- **Test scenarios:**
  - A day with a recorded workout shows its name, duration, and energy; a day without one hides the card entirely.
  - A workout with no energy data shows the session without a kcal figure rather than showing zero.
  - Entries render in chronological order with the slot badge derived from consumption time.
  - Swipe-to-delete asks for confirmation and, once confirmed, removes the entry and updates the hero, macro bars, entry count, and pill.
  - Cancelling the delete confirmation leaves the entry in place.
  - Swipe-to-edit opens the editor for that meal and saving returns updated values to the list.
  - The section header entry count and kcal total match the rendered rows.
- **Verification:** On a day with a seeded Health workout, confirm the card names the session; swipe an entry to delete and confirm the totals fall.

### Phase 4 — Remaining screens

#### U10. Log sheet and capture flow re-skin

- **Goal:** One entry point from the log pill into every existing capture path, with all the capture and confirmation screens restyled.
- **Requirements:** R7, R11, R13
- **Dependencies:** U6
- **Files:**
  - `Fond/Features/Capture/LogSheet.swift` — new
  - `Fond/Features/Capture/CaptureView.swift` — rebuild presentation, preserving identifiers and view-model bindings
  - `Fond/Features/Capture/AnalysisConfirmationView.swift`, `BarcodeCaptureView.swift`, `BarcodeConfirmationView.swift`, `NutritionLabelConfirmationView.swift`, `ManualMealEditor.swift` — restyle
  - `FondUITests/DeterministicJourneyUITests.swift` — the identifier-preservation guard for this unit
  - `FondTests/Features/AnalysisViewModelTests.swift` — unchanged; confirms bindings were not disturbed
- **Approach:** The sheet opens without raising the keyboard, which is a deliberate design decision and the opposite of the usual search-field reflex. Its four modes map to what exists: Photo and Describe route into the existing analysis lifecycle, Scan into the barcode path, Quick add into the manual editor. Saved recipes stand in for the recents list, and tapping one logs it directly. The confirmation screens are restyled only — their view-model bindings, phase handling, and every accessibility identifier stay exactly as they are, because the deterministic journey test drives this flow end to end through those identifiers.
- **Patterns to follow:** Existing mode switching and occasion selection in `Fond/Features/Capture/CaptureView.swift:340-375`; the presentation bindings at `Fond/App/MainTabView.swift:112-149`.
- **Test scenarios:**
  - Opening the sheet does not raise the keyboard.
  - Each of the four modes reaches its existing flow and produces a confirmed meal.
  - Tapping a saved recipe logs it and surfaces the undo toast.
  - Every accessibility identifier asserted by the existing journey coverage still resolves after the restyle.
  - The offline and retry states in the analysis flow still render and still expose their identifiers.
  - Cancelling from any capture entry point returns to Today with nothing saved.
- **Verification:** Run the existing deterministic journey UI test unchanged — it exercises manual entry, the nutrition-label path, and offline persistence, and passing it unmodified is the proof the restyle preserved the flow.

#### U11. Energy detail with the scrub chart

- **Goal:** The drill-down from the hero, with a chart that tracks the finger one-to-one.
- **Requirements:** R3, R8
- **Dependencies:** U8
- **Files:**
  - `Fond/Features/Today/EnergyDetailView.swift` — new
  - `Fond/Design/Charts/ScrubChart.swift` — new
  - `FondTests/Features/EnergyDetailViewModelTests.swift` — new; series derivation and scrub index clamping
- **Approach:** The readout lives in the card header, never as a floating tooltip over the curve. Scrubbing tracks the finger with no easing and no lag — the design is explicit that direct manipulation must feel physical — snapping to data points with a haptic tick at each. The cumulative series is derived from the day's logged entries so its endpoint equals the day total by construction rather than by coincidence; a series computed independently would drift from the hero. Day range ships; Week, Month, and 6M are deferred with the control visible but inert.
- **Patterns to follow:** Swift Charts usage in `Fond/Features/Trends/WeightTrendChart.swift`.
- **Test scenarios:**
  - The cumulative series endpoint equals the day's confirmed calorie total.
  - Scrubbing updates the header value and timestamp and snaps to the nearest data point.
  - Scrubbing past either end of the series clamps to the first or last point rather than reading out of bounds.
  - A day with no entries renders an empty state rather than a flat zero line.
  - A day with a single entry renders without attempting to draw a zero-width area fill.
  - The chart exposes an accessibility summary, since a scrub gesture is not reachable by assistive technology.
- **Verification:** Scrub across a day with several meals and confirm the header value at the last point matches the hero total.

#### U12. Rebuild Trends

- **Goal:** Pinned metric cards with sparklines over the existing trends data plus the new step counts.
- **Requirements:** R1, R14
- **Dependencies:** U4, U5
- **Files:**
  - `Fond/Features/Trends/TrendsView.swift` — rebuild
  - `Fond/Features/Trends/WeightTrendChart.swift` — restyle
  - `Fond/Design/Charts/Sparkline.swift` — new
  - `Fond/Features/Trends/TrendsViewModel.swift` — expose step and sleep series
  - `FondTests/Features/TrendsViewModelTests.swift` — extend for the step and sleep series
- **Approach:** Five cards — Energy intake, Protein, Weight, Sleep, Steps — each with a value and a sparkline in its metric's color. Sleep uses rounded bars with missing nights rendered in the hairline tone, which distinguishes "no data" from "no sleep"; the other metrics use round-cap polylines. The energy card opens the detail screen from U11. `EDIT PINS` is presentational for now. The existing evidence, calibration, and body-composition content stays reachable — it is load-bearing explanation for how targets move and must not be lost to the restyle.
- **Patterns to follow:** `Fond/Features/Trends/TrendsViewModel.swift:92-119` for the load path; existing accessibility identifiers throughout `Fond/Features/Trends/TrendsView.swift`.
- **Test scenarios:**
  - Each card renders its value and sparkline from real data.
  - Sleep nights with no data render in the hairline tone rather than as a zero-height bar.
  - A metric with no history renders an empty card rather than an empty chart frame.
  - The energy card opens the energy detail screen.
  - Calibration and body-composition content remains present and keeps its identifiers.
  - Pull-to-refresh still triggers the health refresh and reload.
- **Verification:** With seeded Health data, confirm all five cards populate and the steps card shows a plausible daily figure.

#### U13. Build the Plan tab

- **Goal:** A destination for goal pace, targets, windows, and adaptation rules.
- **Requirements:** R10
- **Dependencies:** U4
- **Files:**
  - `Fond/Features/Plan/PlanView.swift`, `PlanViewModel.swift` — new
  - `Fond/Features/Settings/NutritionGoalsSettingsView.swift` — content absorbed
  - `FondTests/Features/PlanViewModelTests.swift` — new
- **Approach:** The goal card, rate selector, and projection line read from the existing goal settings and target engine. The targets list and windows are read-only surfacing of values that already exist. The adaptation-rule toggles are the honest gap: `CoachEngine` and `TargetEngine` have no rule switches to bind to. Render them reflecting current engine behavior and disabled with a clear affordance, rather than wiring live toggles to nothing — a toggle that moves but changes no behavior is worse than one that visibly cannot move yet.
- **Patterns to follow:** Goal and protein editing in `Fond/Features/Settings/NutritionGoalsSettingsView.swift`; the pace selector in `Fond/Features/Onboarding/GoalPaceView.swift:17-50`.
- **Test scenarios:**
  - The goal card shows the persisted loss rate and changing it persists.
  - The projection line recalculates from current weight, rate, and target.
  - Targets and windows reflect the values the target engine is actually using.
  - Adaptation-rule toggles render their true current state and are non-interactive.
  - Changing the rate updates the target and Today reflects it after refresh.
  - Unit preference changes are reflected in the displayed weights.
- **Verification:** Change the loss rate in Plan, return to Today, and confirm the target and hero update.

#### U14. Build the Library tab

- **Goal:** Saved meals plus the reference and preferences content the Settings sheet used to hold.
- **Requirements:** R10, R11
- **Dependencies:** U4
- **Files:**
  - `Fond/Features/Library/LibraryView.swift`, `LibraryViewModel.swift` — new
  - `Fond/Features/Settings/SettingsView.swift` — content absorbed, file removed
  - `Fond/Features/Settings/SettingsViewModel.swift` — retained and rebound to Library
  - `FondTests/Features/LibraryViewModelTests.swift` — new
  - `FondTests/Features/SettingsViewModelTests.swift` — retained; export, reset, and health availability coverage moves with the view model
- **Approach:** Saved meals come from `RecipeStore`. Foods, recipes, kitchen inventory, and the workout library are `SOON` rows with no destination. The reference section holds body and health data, Apple Health status, and preferences; export, reset, and image-retention policy live under preferences. `SettingsViewModel` is reused wholesale rather than reimplemented — it already owns export, reset, the destructive-confirmation gate, and health availability, and all of that is tested. The reset confirmation keeps its typed-DELETE gate; it is the most destructive action in the app and the rework must not soften it.
- **Patterns to follow:** `Fond/Features/Settings/SettingsView.swift` section structure and its identifiers; the reset confirmation at `:180-199`.
- **Test scenarios:**
  - Saved meals list from the recipe store and open for use.
  - `SOON` rows are visibly unavailable and do not navigate.
  - Export produces a file and opens the share sheet.
  - Reset still requires the typed confirmation and is refused without it.
  - Apple Health status reflects real availability.
  - Image-retention policy changes persist.
  - Settings identifiers asserted by existing tests still resolve in their new home.
- **Verification:** Run an export and confirm the share sheet appears with a file; type a wrong confirmation string and confirm reset stays disabled.

#### U15. Re-skin onboarding

- **Goal:** Onboarding wears the new system without changing its flow or validation.
- **Requirements:** R1, R5
- **Dependencies:** U4
- **Files:**
  - `Fond/Features/Onboarding/OnboardingView.swift`, `GoalPaceView.swift`, `HealthImportView.swift`, `TargetWeightRangeView.swift` — restyle
  - `Fond/Features/Onboarding/OnboardingStep.swift`, `OnboardingViewModel.swift` — unchanged
  - `FondTests/Onboarding/OnboardingViewModelTests.swift` — unchanged; flow and validation are untouched
  - `FondUITests/FondUITests.swift` — unchanged; the copy-preservation guard for this unit
- **Approach:** Onboarding is absent from the design handoff's screen list, so there is no mock to match — apply the token and type layer and keep the step sequence, copy, and validation as they are. The chapter-numbered `EditorialScaffold` framing is replaced by an equivalent dark scaffold. Copy stays byte-identical because the UI test suite asserts on it directly; changing it here would mean rewriting tests for no design reason.
- **Patterns to follow:** The accessibility-size branching at `Fond/Features/Onboarding/OnboardingView.swift:158` and `:173`.
- **Test scenarios:**
  - The full onboarding journey completes and lands on Today.
  - Health-denied still routes to the fallback profile path.
  - Validation still rejects out-of-range height and weight.
  - The aggressive-pace acknowledgement and below-floor guard still gate progression.
  - Onboarding renders without clipping at accessibility XXXL, the size the existing dedicated test covers.
- **Verification:** Run the existing onboarding UI tests unmodified; they assert on copy this unit deliberately preserves.

### Phase 5 — Cutover

#### U16. Retire the legacy theme and realign the test suite

- **Goal:** No editorial-era code remains, and the test suite matches the app that now exists.
- **Requirements:** R1, R13
- **Dependencies:** U6, U7, U8, U9, U10, U11, U12, U13, U14, U15
- **Files:**
  - `Fond/Design/FondTheme.swift` — remove `AppPalette`, `EditorialScaffold`, `FloatingTabContentClearance`, and the editorial view extensions
  - `Fond/Design/Components/EditorialCard.swift`, `MetricRow.swift` — removed
  - `FondUITests/DeterministicJourneyUITests.swift`, `FondUITests/FondUITests.swift` — update assertions coupled to changed copy
  - `FondTests/Design/` — remove coverage for deleted components
  - `FondTests/Features/HistoryViewModelTests.swift` — retained; the view model survives
- **Approach:** This is the clean-cutover unit. Grep for every removed symbol and confirm zero references before deleting. On tests: identifiers were preserved throughout, so the churn is confined to assertions on user-facing copy that the redesign genuinely changed. Update those to the new copy — do not weaken an assertion to a substring or a soft existence check to make it pass, because the specificity is what gives the journey test its value. Onboarding copy did not change, so those assertions should need no edit; if one fails, it is a real regression from U15, not test drift.
- **Patterns to follow:** Existing assertion style in `FondUITests/DeterministicJourneyUITests.swift:11-45`.
- **Test scenarios:**
  - The full unit and UI suites pass.
  - No source file references any removed symbol.
  - The deterministic journey still covers manual entry, the nutrition-label path, and offline persistence across a relaunch.
  - Onboarding tests pass without modification.
- **Verification:** Full suite green on the `Fond` scheme, and a grep for the removed symbols returns nothing.

---

## Scope Boundaries

### Deferred to follow-up work

- The food catalog and portion screen. Both assume a saved-foods model with per-food portion memory that does not exist. The log sheet reaches existing capture paths instead.
- Week, Month, and 6M ranges on the energy detail chart. The control renders; only the day range is wired.
- Water, workout, weight, and note log types from the pill's long-press menu. Only the food path is wired.
- Live adaptation-rule toggles. They render their true current state and are non-interactive until `CoachEngine` and `TargetEngine` grow rule switches.
- `EDIT PINS` on Trends.
- Broader HealthKit capture — resting heart rate, HRV, mindful minutes. Available and worth leaning on later, but nothing in this design consumes them.

### Outside this rework

- The gateway, analyzer, and DGX model work under `FondGateway/`, `MealAnalyzer/`, and `deploy/`.
- The logo, app icon, and any light-surface inversion of the mark.
- Recipes, kitchen inventory, and the workout library as product surfaces. The design marks all three `SOON`.
- Planned and guided training. The design marks it `COMING SOON`.

---

## System-Wide Impact

- **Minimum OS.** Raising the deployment target to iOS 26 drops support for iOS 18 through 25. Acceptable for a single-user personal app; it would not be for a distributed one.
- **Database schema.** One additive migration (`v9`) adding a nullable column. Forward-only, consistent with the existing eight migrations, and safe on populated databases.
- **HealthKit authorization.** Step count is a new read type. A user who authorized before this ships will not have granted it, and the UI must treat that as absent data rather than as an error.
- **Accessibility.** Identifiers are preserved deliberately, so the automated coverage keeps working. Dynamic Type support is an existing tested contract that the fixed-pt design spec must bend to, not the other way round.
- **Bundle size.** Six font faces are added. Modest, but the reason to ship only the weights actually used.
- **No change** to the analyzer contract, App Attest, export formats, or the database schema beyond `v9`.
- **Query cost on Today.** The date rail turns Today from a one-day read into a one-day read plus a windowed day-summary read on every selection. The window is bounded, but Today is the app's hottest screen and the rail redraws on every scroll — the windowed query in U7 is what keeps this from degrading as history accumulates.
- **Failure propagation.** Two new failure modes have no precedent in the app: a font that fails to resolve at runtime silently falls back to San Francisco and quietly destroys the design, which is why U1 asserts resolution rather than trusting registration; and a `v9` migration failure would block app launch entirely, since `AppDatabase` runs migrations before the UI exists. The migration is additive and nullable, which is the shape least likely to fail, but it is the one change in this plan that can brick a launch rather than degrade a screen.

---

## Risks & Dependencies

- **`tabViewBottomAccessory` may not accommodate the pill's design.** The system controls the accessory's placement, sizing, and minimization behavior, and it varies with scroll state and orientation. If it cannot carry the pill's content, the fallback is a `safeAreaInset` above the tab bar — which loses the system glass treatment but keeps full layout control. Worth probing early in U6 rather than discovering it late.
- **Font licensing.** Sora, Hanken Grotesk, and DM Mono are Google Fonts under the SIL Open Font License, which permits bundling. Confirm the license files ship alongside them.
- **The design assumes data the app must now derive.** Slot badges come from consumption time rather than a stored occasion, so the labelling is approximate at unusual hours. Called out so it is not later mistaken for a bug.
- **Scale of the diff.** Every view file changes. U16 is the unit that catches whatever the screen units missed, and it must not be dropped under pressure — a half-migrated theme is worse than either state.
- **Liquid Glass over dark content.** The system tab bar's material is legible over the design's near-black canvas in principle, but this is worth an early visual check rather than an assumption; brass tint on glass over `#0E0D0A` is an untested combination.
- **HealthKit re-authorization is user-visible.** Adding step count to the read set means an existing install gets a fresh permission sheet on the first launch after this ships. That is correct behavior, but it arrives unannounced in the middle of a redesign, and a denial must leave the Steps card empty rather than broken.
- **Migrations are forward-only.** Running a `v9` database against an older build is unsupported — GRDB's migrator has no down path here and none of the existing eight migrations provide one. Not a concern for a single-user app that only moves forward, but it means testing a build on the primary device is a one-way door for that database.

---

## Open Questions

- Where does day-complete marking belong on the rail? The completeness flag is load-bearing for calibration but the design never accounts for it. U7 puts it in the day context; if that proves cramped, a day-detail affordance is the alternative.
- Should the rail's per-day state dot reflect logging activity, target attainment, or day completeness? The design specifies a 5pt dot per cell but never says what it encodes. This shapes the windowed query's shape, so it wants an answer before U7 rather than during it.
- Should past days be fully read-only, or should adding a missed meal to a past day be allowed? The design says "read-only except editing an entry", which does not settle backfill. Current behavior allows it through History.

---

## Sources & Research

**Design**

- `docs/design/fond-calorie-macro/README.md` — the handoff. Tokens, per-screen specs, interaction table, and state model. Authoritative for values.
- `docs/design/fond-calorie-macro/Fond Design System.dc.html` — component-level reference at 390pt.
- `docs/design/fond-calorie-macro/Fond App Shell.dc.html` — interactive prototype including the rough-day state reference.

**Codebase anchors**

- `Fond/App/MainTabView.swift:48-101` — the three-tab shell being replaced; `:150-183` — the lifecycle blocks that must survive.
- `Fond/Design/FondTheme.swift:31-70` — the light/dark palette being removed; `:88-135` — `EditorialScaffold`, the shared scaffold every screen currently uses.
- `Fond/Domain/HealthObservation.swift:16-45` — the scalar observation model and metric enum the health extension changes.
- `Fond/Health/HealthKitClient.swift:298-317` — the metric-to-HealthKit-type mapping; `:247-251` — where workouts currently discard everything but duration.
- `Fond/Database/Migrations.swift:82-86` — the `v2` additive-column migration `v9` mirrors.
- `Fond/Stores/MealStore.swift:159-177` — `daySnapshot(on:)`, `historySnapshot()`, and `setDayComplete` — the three calls the date rail depends on.
- `Fond/Features/Capture/CaptureView.swift:5-30` — `MealOccasion` as analyzer evidence, confirming it is never persisted.
- `project.yml:25-58` — the `sources: [Fond]` glob and `info.properties`, which is why fonts register here and not in the plist.

**External**

- `tabViewBottomAccessory` is iOS 26+ only and requires an availability boundary below that — the reason U1 raises the deployment target rather than forking.
- Under the iOS 26 SDK, `TabView` renders as Liquid Glass by default. `UIDesignRequiresCompatibility` is an app-wide legacy opt-out, not a per-view switch, and `.toolbarBackground` does not restore the pre-26 appearance. Reproducing the spec'd tab bar would require a custom container — the decision recorded above declines that.
- The system supplies the accessory's material; adding a glass effect or opaque background to accessory content produces nested-glass artifacts.
