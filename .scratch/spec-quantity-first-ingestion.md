---
title: 'Quantity-first ingestion with authoritative macros'
type: 'feature'
created: '2026-07-24'
status: 'done'
baseline_commit: '9213021d84a1ce13e39cc51a08c21dcda9282852'
context:
  - 'docs/design/fond-calorie-macro/README.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Fond asks the user to type the numbers Fond exists to figure out. Photo/describe confirmation exposes free-text `calories`, `protein`, `carbs`, and `fat` per item (`AnalysisConfirmationView.swift:278-352`), and Quick add is nothing but four macro fields (`ManualMealEditor.swift:61-71,143-147`). Worse, analyzer items store absolute macros with no per-unit basis, so editing `amount` desyncs the numbers instead of rescaling them. The user knows ingredients and quantities and will never know macros.

**Approach:** Make every macro value derive from an authoritative source and become immutable to the user. Store a per-unit nutrient basis alongside each item so quantity edits rescale exactly. Give the user exactly two levers: change the quantity, or correct the ingredient — which re-resolves that ingredient against USDA FoodData Central and recomputes its macros. Delete every raw macro input.

## Boundaries & Constraints

**Always:** Macros are computed, never typed. Every item carries provenance naming its source. Quantity edits rescale from the stored basis, never from the currently displayed values (no compounding drift). Tapping Confirm never blocks on the network. Preserve the existing capture entry points (photo, describe, barcode, nutrition label, saved recipe), the offline analysis queue, App Attest coverage on every gateway route, and the barcode and nutrition-label rescaling that already works. New UI uses the `Fond/Design` token and component layer.

**Ask First:** Any change to the `/v1/analyze` contract or the analyzer model prompt. Any migration that can drop or rewrite existing meal rows. Removing the offline capture path. Adding a nutrition provider beyond USDA FoodData Central and Open Food Facts.

**Never:** A user-facing text field bound to calories, protein, carbohydrate, or fat. A backward-compatibility shim keeping the old editors alive alongside the new ones. Unit conversion between incompatible units (g↔ml) — a unit change requires re-resolution. Broadening into HealthKit, Trends, Plan, or Library work.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|
| Quantity edit, basis present | Item resolved to USDA, 150 g → 200 g | Macros recomputed from the stored basis at the new amount | N/A |
| Quantity edit, no basis | Legacy or unmatched item, 150 g → 200 g | Macros scaled proportionally from the item's original amount | N/A |
| Quantity edit, zero/negative/non-finite | Stepper or field yields ≤ 0 | Rejected; last valid quantity retained | Inline message, item unchanged |
| Ingredient correction | User replaces "chicken breast" with a USDA "chicken thigh" row | Item's name, basis, macros, and provenance replace wholesale; quantity retained | N/A |
| Correction, no USDA match | Query returns zero rows | Offer an analyzer re-estimate for that item name | Estimate carries `modelEstimated` provenance |
| Analyzer item resolution | Candidate presented after analysis | Each item resolved against USDA in the background; row shows the source once matched | Unmatched items keep analyzer values and a proportional basis |
| Confirm while resolution in flight | User taps Confirm early | Saves immediately with whatever basis each item currently has | Never blocks or fails on pending lookups |
| Food search offline | No connectivity | Search surfaces an offline state and points to photo/describe | Photo/describe still queues for later analysis |
| USDA key absent or upstream down | Gateway has no key, or FDC errors | Search returns a service-unavailable failure | Client shows retry; correction falls back to analyzer estimate |

</frozen-after-approval>

## Code Map

- `Fond/Domain/Barcode.swift` -- `BarcodeCandidate` already models a per-unit food (basis, serving mass, provider, licence) and rescales via `scaledNutrition(quantity:)`. Generalize it; do not duplicate it.
- `Fond/Domain/Nutrition.swift:131-187` -- `NutritionProvenance` already carries `nutrientBasis`, `servingMassGrams`, `servingVolumeMilliliters`. Adding the per-basis nutrient values makes it a complete rescaling record.
- `Fond/Domain/Meal.swift:33-44` -- `MealItem`, the ingredient type.
- `Fond/Database/Migrations.swift:413-431` -- `v7`/`v8` add columns to `mealItems` and `recipeItems` in one loop; `v9` is current head. Copy this shape.
- `Fond/Stores/MealStore.swift:529-590` -- provenance maps to normalized columns, not JSON; both directions need the new fields.
- `FondGateway/src/router.ts:182-200,232` -- `barcodeHandler` is the template for a new route: rate limit, decode, App Attest, resolve, respond.
- `FondGateway/src/barcodeResolver.ts:558-624` -- already calls USDA `/fdc/v1/foods/search`; the query and `dataType` filter are hardcoded for barcodes.
- `FondGateway/src/contracts.ts:96-180` -- barcode request/response schemas and candidate limits.
- `Fond/Analyzer/BarcodeClient.swift:3-64` -- transport protocol, client protocol, error enum, App Attest wiring. Template for the search client.
- `Fond/Features/Capture/MealCaptureLifecycle.swift:141-152` -- `correct(_:in:)`, the single owner of item edits.
- `Fond/Features/Capture/LogSheet.swift:1-26` -- its own comment states the design's food catalogue "has no model behind it yet". This spec builds it.
- `FondUITests/DeterministicJourneyUITests.swift:21-25`, `FondUITests.swift:136-158,219-222,380-383`, `ShellNavigationUITests.swift:149-153` -- drive `manual-meal-calories` and `analysis-item-calories-0`; both disappear.

## Tasks & Acceptance

**Execution — Phase A: resolution spine (no user-visible change)**

- [x] `Fond/Domain/Food.swift` (renamed from `Barcode.swift`) -- `BarcodeCandidate` is now `FoodCandidate`; `BarcodeProvider`/`BarcodeNutrientBasis`/`BarcodeScaledNutrition`/`BarcodeNutritionError` followed. Candidate validation moved onto the type as `isWellFormed` so both clients judge a candidate identically.
- [x] `Fond/Domain/Nutrition.swift` -- basis nutrients added to `NutritionProvenance`, plus `withBasis(...)`. Fixed a live bug: `recordingCorrections` ignored its argument and re-copied the existing field list, so every correction recorded nothing.
- [x] `Fond/Domain/Meal.swift` -- `MealItem.rescaled(toAmount:)`, plus `withProportionalBasis()`, `adoptingCatalogueNutrition(_:from:)`, `amountStep`, and `maximumAmount`.
- [x] `Fond/Domain/FoodMeasurement.swift` -- new; resolves a free-text unit to a mass or volume so an estimate can meet a catalogue basis, and returns nil for countable units rather than guessing what a slice weighs.
- [x] `Fond/Database/Migrations.swift` -- `v10-nutrient-basis` over `mealItems` and `recipeItems`.
- [x] `Fond/Stores/MealStore.swift`, `RecipeStore.swift` -- basis round-trips in both directions.
- [x] `FondGateway/src/barcodeResolver.ts` -- USDA search extracted and name-queryable across Branded, Foundation, and SR Legacy; `searchByName` added; barcode path keeps its GTIN verification.
- [x] `FondGateway/src/contracts.ts` -- versioned food-search schemas reusing the candidate schema; query bounded to 200 code units.
- [x] `FondGateway/src/router.ts`, `securityCore.ts`, `appAttest.ts`, `errors.ts` -- `POST /v1/foods/search`, App Attest gated with single-use challenge and replay detection, new `FOOD_NOT_FOUND` code.
- [x] `Fond/Analyzer/FoodSearchClient.swift`, `AppAttestClient.swift` -- new client and its signed transport.
- [x] `Fond/App/AppDependencies.swift` -- registered live and in the UI-test composition via a deterministic `UITestFoodSearch`.
- [x] `Fond/Features/Capture/MealCaptureLifecycle.swift` -- resolves items when a candidate is presented, persists the enriched draft, and never restates an item the user has already corrected.

**Execution — Phase B: quantity-first experience**

- [x] `Fond/Features/Capture/FoodSearchView.swift` -- new; owns its view model from the search dependency so a re-rendering sheet closure cannot reset the selection.
- [x] `Fond/Features/Capture/PortionSheet.swift` -- new; stepper, unit chips, after-logging preview.
- [x] `Fond/Features/Capture/IngredientRow.swift` -- new; the read-only ingredient row shared by the confirmation screen and the logged-meal editor.
- [x] `Fond/Design/Components/AmountStepper.swift` -- new; the single quantity control, used by all four surfaces.
- [x] `Fond/Features/Capture/AnalysisConfirmationView.swift` -- rows are read-only with a quantity stepper and a correction affordance; every macro field deleted.
- [x] `Fond/Features/Capture/ManualMealEditor.swift`, `MealEditorViewModel.swift` -- deleted. Replaced by `LoggedMealEditor` + `LoggedMealEditorViewModel` for editing a logged meal, and by food search for adding one.
- [x] `Fond/Features/Capture/LogSheet.swift` -- Quick add became Search.
- [x] `Fond/Features/Capture/BarcodeConfirmationView.swift`, `NutritionLabelConfirmationView.swift` -- quantity text fields replaced by `AmountStepper`.
- [x] `Fond/App/MainTabView.swift` -- three stacked `.sheet` modifiers consolidated into one enum-driven presentation.
- [x] `FondUITests/` -- migrated onto the search and quantity identifiers.
- [x] `FondTests/` -- I/O matrix covered across five new test files plus `LoggedMealFixture`.

**Acceptance Criteria:**

- Given any capture path, when the user reaches confirmation, then no control accepts a typed calorie or macro value.
- Given a logged meal, when its item is inspected, then it names the source that produced its macros.
- Given an item resolved from USDA, when the quantity doubles, then every macro doubles and a second edit back to the original restores the original values exactly.
- Given a mis-identified ingredient, when the user picks a different food, then that item's macros, basis, and provenance are replaced while the rest of the meal is untouched.
- Given the gateway has no USDA key, when a search runs, then the client reports service-unavailable and correction still offers an analyzer estimate.
- Given a database written before this change, when the app launches, then every existing meal reads back and rescales proportionally.

## Design Notes

`BarcodeCandidate` is already the right shape for a source-agnostic food: per-basis nutrients, `nutrientBasis`, serving mass and volume, provider, external id, attribution, licence, plus `scaledNutrition(quantity:)`. Generalizing it to `FoodCandidate` means barcode lookup, name search, and ingredient correction all share one rescaling implementation.

Resolution runs when the candidate is presented, not when Confirm is tapped. "On confirm" means inside the confirmation flow: the user sees each item's real source and can correct it before saving, and a slow or failed lookup degrades to a proportional basis instead of stalling the save.

Basis, not current values, is the rescaling input:

```swift
// 100 g basis: 165 kcal. amount 150 g -> 247.5. amount 200 g -> 330.
let scale = newAmount * gramsPerUnit / basis.amount
calories = basis.calories * scale
```

Rescaling from displayed values instead would compound rounding across successive edits and drift from the source.

## Verification

**Commands:**
- `xcodebuild -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' test` -- expected: all unit and UI tests pass, including the migrated identifiers.
- `cd FondGateway && npm test` -- expected: food-search route tests pass, including App Attest rejection and the absent-key path.

**Manual checks:**
- Photograph or describe a meal, confirm each item names its source, change one quantity and watch only that item's macros move, correct one ingredient and watch its macros replace.
- Airplane mode: search reports offline, photo/describe still queues, and the queued analysis completes on reconnect.

## Spec Change Log

**Implementation deviations, recorded during step 3.**

- `Fond/Domain/Barcode.swift` was renamed to `Food.swift`. Leaving a file named for barcodes holding the app's general food type would have misled the next reader.
- Two pre-existing bugs sat inside the blast radius and were fixed rather than preserved: `NutritionProvenance.recordingCorrections` discarded its argument, and `FoodCandidate.mealItem` threw `invalidQuantity` for an empty name.
- `FondScaffold`'s no-action overload built its bottom `safeAreaInset` from an `EmptyView`, which still carried the footer's padding and opaque background. The bar covered the scroll content, hiding it and swallowing every tap inside it. Found through `FoodSearchView` — the only screen using that overload — where two separate buttons reported as hittable yet never fired. Fixed in the component.
- `MainTabView` carried three `.sheet` modifiers on one view. SwiftUI honours one; the rest render but stay inert. Consolidated into a single `LogPresentation` enum.
- The portion step is shown by swapping `FoodSearchView`'s content rather than by pushing or presenting, because a second presentation raised from inside an already-presented sheet did not reliably appear.
- The design's after-logging preview needs the day's remaining calories, which a capture sheet does not own. `PortionSheet` takes `remainingBefore` optionally and falls back to showing the portion's own total.
- Deployment-target note: the spec's verification command named a simulator that does not exist on this machine; corrected to iPhone 17 Pro.

**Review round 1 — findings fixed, recorded during step 4.**

Three reviewers ran against the diff: a cold-read adversarial pass, an edge-case
pass with repository access, and an acceptance audit against this spec and the
design handoff. Everything below was caused by this change and fixed in place;
nothing required renegotiating the frozen intent.

- **Confirmed meals could silently vanish.** Catalogue resolution runs on a
  background task and persisted its snapshot unconditionally. Confirming while a
  lookup was in flight let the stale draft upsert over the confirmed row,
  flipping `state` back and clearing `confirmedAt` — which removes the meal from
  today's total, history, and calibration with nothing surfaced. Fixed twice
  over: `MealStore.saveDraft` now refuses to downgrade a confirmed row, and
  `resolvingCatalogueNutrition` compare-and-sets against the stored meal before
  writing, so a correction made mid-lookup also survives.
- **A silent doubling in unit conversion.** `basisPerUnit` treated any
  unrecognised unit as one whole serving for a per-serving candidate. A "2
  cookies" serving asked for a "cookie" returned the two-cookie figure, doubling
  every amount logged against it, finite and unflagged. Now only the candidate's
  own serving label — or an explicit "1 <unit>" spelling — counts as one serving.
- **The catalogue's top hit was adopted without checking it was the right food.**
  A vague analyzer name like "soup" could take an unrelated row's macros and be
  stamped `catalogResolved` at high confidence. `catalogueMatch` now requires the
  names to contain one another.
- **"No USDA key" was indistinguishable from "no such food".** Both collapsed to
  404, so a misconfigured gateway told the user their food did not exist and the
  client treated it as final. Added `FOOD_SEARCH_UNCONFIGURED` (503), which the
  client already maps to a retryable failure.
- **The no-match state was a dead end.** The I/O matrix promised an analyzer
  re-estimate when the catalogue has no row; it was unimplemented. Added
  `MealCaptureLifecycle.estimatedItem(named:replacing:)` and surfaced it in the
  correction flow, carrying `modelEstimated` provenance and a proportional basis.
  Relatedly, `.notFound` now renders the empty state rather than an error, since
  a food the catalogue lacks is an ordinary outcome.
- **Raw enum values were shown to the user.** A corrected row's source line read
  `usda_fooddata_central · per_100_grams`. Provenance now maps back to display
  names. Caught by a new UI test, not by reading.
- Smaller: `adoptingCatalogueNutrition` did not validate `amount`, so zero or
  negative produced a finite nonsense item at high confidence;
  `withProportionalBasis` checked only calories for finiteness; `AmountStepper`
  could not decrement an amount that arrived above its ceiling; a concurrent save
  in `LoggedMealEditorViewModel` returned success and dismissed the editor while
  the real save was still in flight; ounces resolved only as mass, so every
  beverage fell back to an estimate.

Three findings were deferred rather than fixed — see `deferred-work.md`. The
largest is that resolution rarely fires for countable analyzer units, because
USDA whole foods are per-100g and the analyzer emits "bowl". Refusing to guess is
the boundary working as specified; making it fire more often means threading USDA
`foodPortions` through, which is its own change.

## Suggested Review Order

**The idea, in one type**

- Start here: provenance is no longer a label, it is a complete rescaling record.
  [`Nutrition.swift:167`](../Fond/Domain/Nutrition.swift#L167)

- The single rescaling rule the whole app calls; basis first, proportional fallback.
  [`Meal.swift:79`](../Fond/Domain/Meal.swift#L79)

**Where the arithmetic can lie**

- Refuses to convert what it cannot measure — the source of both safety and coverage limits.
  [`FoodMeasurement.swift:69`](../Fond/Domain/FoodMeasurement.swift#L69)

- One place builds a catalogue item, so every entry point agrees on basis and provenance.
  [`Food.swift:185`](../Fond/Domain/Food.swift#L185)

**Writes that happen behind the user**

- Compare-and-set: a correction or confirm made during a lookup outranks the snapshot.
  [`MealCaptureLifecycle.swift:163`](../Fond/Features/Capture/MealCaptureLifecycle.swift#L163)

- Second line of defence — a draft write can never downgrade a confirmed meal.
  [`MealStore.swift:147`](../Fond/Stores/MealStore.swift#L147)

- Requires the names to match, so a vague "soup" cannot adopt an unrelated food.
  [`MealCaptureLifecycle.swift:216`](../Fond/Features/Capture/MealCaptureLifecycle.swift#L216)

**The catalogue**

- New route, App Attest gated exactly like barcode lookup.
  [`router.ts:205`](../FondGateway/src/router.ts#L205)

- Name search over Branded, Foundation, and SR Legacy; unconfigured fails loudly.
  [`barcodeResolver.ts:767`](../FondGateway/src/barcodeResolver.ts#L767)

- Mirrors BarcodeClient so both sources decode into one candidate type.
  [`FoodSearchClient.swift:80`](../Fond/Analyzer/FoodSearchClient.swift#L80)

- The escape hatch: a food no catalogue carries is still loggable.
  [`MealCaptureLifecycle.swift:60`](../Fond/Features/Capture/MealCaptureLifecycle.swift#L60)

**What the user actually touches**

- Every nutrient is read-only text; quantity and identity are the only inputs.
  [`IngredientRow.swift:9`](../Fond/Features/Capture/IngredientRow.swift#L9)

- One quantity control everywhere; the ceiling is deliberately asymmetric.
  [`AmountStepper.swift:9`](../Fond/Design/Components/AmountStepper.swift#L9)

- Search and portion in one view, swapped in place rather than presented.
  [`FoodSearchView.swift:57`](../Fond/Features/Capture/FoodSearchView.swift#L57)

- The design's portion screen: stepper, unit chips, after-logging preview.
  [`PortionSheet.swift:8`](../Fond/Features/Capture/PortionSheet.swift#L8)

**Two bugs worth understanding before they bite again**

- An empty footer built an opaque bar that hid content and ate every tap.
  [`FondScaffold.swift:56`](../Fond/Design/Components/FondScaffold.swift#L56)

- Three stacked sheet modifiers rendered but stayed inert; now one enum.
  [`MainTabView.swift:117`](../Fond/App/MainTabView.swift#L117)

**Supporting**

- Additive, nullable, both tables — pre-existing rows keep working.
  [`Migrations.swift:439`](../Fond/Database/Migrations.swift#L439)

- The races and the estimate fallback, covered.
  [`ResolutionRaceTests.swift:1`](../FondTests/Features/ResolutionRaceTests.swift#L1)

- Unit conversion, silent-doubling, and ambiguous ounces.
  [`FoodCandidateTests.swift:1`](../FondTests/Domain/FoodCandidateTests.swift#L1)