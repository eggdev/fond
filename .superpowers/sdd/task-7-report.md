# Task 7 Report — Weekly Calibration, Coaching, and Trends

## Result

Implemented bounded coaching, weekly calibration orchestration, an evidence-led Trends screen, and a transparent Today target explanation.

- `CoachEngine` emits deterministic message codes with typed factual values. Today derives it from a single stored snapshot of the target, confirmed meal total, complete-day count, latest calibration, and Oura-preferred sleep evidence. Short sleep can add context but cannot alter any target number.
- Weekly review reads one 28-day GRDB evidence snapshot, fits `WeightTrend`, calls `CalibrationEngine`, persists an auditable versioned decision, and regenerates only already-planned targets after the review day.
- Trends shows smoothed weight, average confirmed intake, average target, estimated deficit, complete-day and weigh-in counts, eligibility, the applied change, and a plain-language reason.
- Today’s “Why this number?” disclosure lists maintenance, planned deficit, estimated resting floor, activity baseline, activity credit, the last calibration, safety, and the resulting equation. Legacy targets display unavailable evidence as “Not recorded.”
- The former shell-only Trends empty state is replaced by real empty, eligible, and held states.

## RED / GREEN evidence

### RED

The initial focused run exited 65 at compile time because `CoachEngine`, weekly review types, and `TrendsViewModel` did not exist. The tests had already specified deterministic codes/facts, sleep invariance, capped eligible adjustment, a reasoned hold, historical immutability, future target audit fields, and atomic rollback.

A final edge-case TDD pass exposed a real presentation defect: with complete intake but zero weigh-ins, Trends published `NaN` smoothed weight and a fabricated `0` deficit. The new test failed with those exact values before the model switched both metrics to unavailable evidence.

The independent review follow-up added three failing contracts before their fixes: pre-Task-7 target JSON had to decode through `TargetStore`, `MealStore`, and weekly evidence without fabricated fields; Today had to derive coaching from persisted meals/completeness/sleep instead of local prose branches; and overlapping weekly reviews had to persist exactly one decision. The RED run exited 65 because `TodayViewModel.coachGuidance` did not yet exist.

### GREEN

Final focused run on the iPhone 17 Pro simulator:

```text
CoachEngineTests: 6 passed
LegacyTargetCompatibilityTests: 3 passed
MealStoreTests: 6 passed
OnboardingViewModelTests: 7 passed
TargetEngineTests: 12 passed
TodayViewModelTests: 4 passed
TrendsViewModelTests: 5 passed
FondUITests Task 7 selection: 7 passed
Total: 50 passed, 0 failed
** TEST SUCCEEDED **
```

Command:

```bash
xcodebuild test -project Fond.xcodeproj -scheme Fond \
  -destination 'platform=iOS Simulator,name=iPhone 17 Pro' \
  -only-testing:FondTests/CoachEngineTests \
  -only-testing:FondTests/TrendsViewModelTests \
  -only-testing:FondTests/TargetEngineTests \
  -only-testing:FondTests/TodayViewModelTests \
  -only-testing:FondTests/LegacyTargetCompatibilityTests \
  -only-testing:FondTests/MealStoreTests \
  -only-testing:FondTests/OnboardingViewModelTests \
  -only-testing:FondUITests/FondUITests/testTargetExplanationDisclosesEveryInput \
  -only-testing:FondUITests/FondUITests/testLiveCoachGuidanceUsesShortSleepAsContextOnly \
  -only-testing:FondUITests/FondUITests/testLegacyTargetExplanationMarksMissingEvidenceNotRecorded \
  -only-testing:FondUITests/FondUITests/testTrendsShowsEligibleEvidenceAndAccessibleChartSummary \
  -only-testing:FondUITests/FondUITests/testTrendsShowsReasonedHold \
  -only-testing:FondUITests/FondUITests/testTrendsEvidenceRemainsReachableAtAccessibilitySize \
  -only-testing:FondUITests/FondUITests/testTrendsEmptyStateDirectsTheNextAction
```

The UI selection proves explanation disclosure, honest legacy-field semantics, live poor-sleep coaching with an unchanged `2,200 kcal` target, directed empty state, eligible evidence with accessible chart/text summary, a reasoned held state, and reachability at accessibility XXXL with Reduce Motion enabled.

## Evidence snapshot and persistence semantics

`TargetStore.weeklyEvidenceSnapshot` performs one `database.writer.read` transaction. That single snapshot contains:

- up to 28 explicitly complete days and only confirmed meal calories;
- matching stored target values for the average-target calculation;
- body-mass observations from the same 28-day window, converted from canonical kilograms to pounds;
- the current maintenance estimate;
- all stored future targets;
- the latest calibration decision.

The snapshot has a UUID, capture time, and through-day. `WeeklyReviewOrchestrator` fits the snapshot’s weight points, passes its UUID and through-day into `CalibrationEngine`, and persists those identifiers on the decision. A repeated screen load inside seven days reuses the latest decision instead of writing another audit row.

`TargetStore.saveWeeklyReview` writes the decision and every regenerated target in one GRDB writer transaction. Before writing, it compares the latest persisted decision ID with the evidence snapshot’s latest decision ID. A concurrent stale writer is rejected, reloads the winner, and returns that decision without a duplicate audit row. The overlapping-review test proves two simultaneous calls produce one persisted decision. The same transaction rejects every write if any target day is not strictly after the review day; the rollback test proves that an invalid historical target leaves both the historical row and calibration history unchanged.

Eligible `−1.7 lb/week` evidence with `2,000 kcal/day` confirmed intake produces formula-defined observed maintenance of `2,850 kcal/day`. Against a `2,500 kcal/day` estimate, the applied change is capped at `+100 kcal/day`. Future targets retain their deficit, activity baseline/credit, and safety inputs; they increment calculation version and record calibration decision ID/time. Historical and same-day targets are never rewritten. Ineligible evidence persists a zero-change decision with its specific hold reason and leaves future targets untouched.

`MealStore.fetchDailySnapshot` is also one GRDB read transaction. It returns the stored target, confirmed meal total, cumulative complete-day count, latest calibration, and bounded sleep evidence. “Last night” is the exact preceding local day; the baseline averages up to 28 earlier sleep days. Both the live sync and coach snapshot use the same preferred source map, including Oura for sleep. `TodayViewModel` passes only those stored values to `CoachEngine`, and Today renders the engine’s message codes and typed facts rather than independently inferring coaching.

The two fields introduced after the original target schema—resting floor and active-energy baseline—decode as optional. Legacy payload tests prove no schema-version fallback is invented: stores and Trends remain usable, while the explanation labels missing values “Not recorded.” Recalibration preserves a legacy target’s saved safety state when resting-floor evidence is absent instead of manufacturing a comparison.

## Visual thesis and critique

The UI extends Fond’s established editorial ledger: warm paper, dark ink, moss evidence labels, a single terracotta trend line, serif headlines, hairline rules, and no dashboard-card grid. Metrics read like a compact evidence statement; calibration ends with a verdict and reason rather than a score.

Full-screen captures at 1206 × 2622:

- `.superpowers/sdd/task-7-screenshots/today-target-explanation.png`
- `.superpowers/sdd/task-7-screenshots/trends-eligible.png`
- `.superpowers/sdd/task-7-screenshots/trends-ineligible-hold.png`

All three were launched with Dark interface style. Fond intentionally retains its fixed paper/ink palette in that environment; the screenshots confirm readable system chrome and high text/rule contrast rather than silently inheriting low-contrast dark controls.

Issues found and corrected during screenshot inspection:

1. Swift Charts initially forced a 0–200 lb y-axis, visually flattening a meaningful 3.4 lb movement. The chart now uses a padded evidence-domain scale, making direction legible without exaggerating labels.
2. The chart initially lost its accessibility identifier through Swift Charts’ generated representation. An outer semantic element now exposes “Smoothed weight trend,” while the visible textual summary states endpoints and weekly direction.
3. The first held-state capture showed only the oversized accessibility header, not the reason. Hold capture now uses normal Dynamic Type and scrolls to the evidence counts and weekly verdict; a separate UI test verifies the same content remains reachable at accessibility XXXL.
4. The first Today capture left the safety row under the tab bar. The final capture uses a controlled scroll and shows every input—including the resting floor—plus the safety sentence, full equation, sleep invariance statement, and meal boundary without clipping.
5. Motion is limited to the disclosure transition and becomes identity when Reduce Motion is enabled. The chart itself does not animate.

## Commit and concerns

Task 7 commit: `feat: explain calorie and weight trends`

Independent-review hardening commit: `fix: harden coaching evidence flow`

No functional blockers remain. The weekly runner is intentionally triggered when Trends loads and is guarded to one persisted review per seven days; there is no background scheduler in Task 7. Future regeneration updates stored future targets only—it does not invent unscheduled target rows. Legacy targets can lack the two evidence fields added in Task 7; the app deliberately keeps those values unknown, explains that state, and preserves the saved safety classification during recalibration rather than inventing historical inputs.
