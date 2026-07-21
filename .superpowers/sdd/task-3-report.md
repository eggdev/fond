# Task 3 Report: Deterministic Targeting Engines

## Status

Complete. Task 3 domain, targeting engines, persistence adapter, and focused tests are implemented under Swift 6 strict concurrency.

## TDD evidence

### RED

Command from the brief:

```sh
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -only-testing:FondTests/Targeting CODE_SIGNING_ALLOWED=NO
```

The test target failed to compile before production code existed, with the expected missing-domain/engine failures including:

- `Cannot find type 'TargetInput' in scope`
- `Cannot find type 'CalibrationInput' in scope`
- `Cannot find type 'WeightTrendResult' in scope`
- `Cannot find type 'CalibrationDecision' in scope`

Exit code: 65, `** TEST FAILED **`.

### GREEN

Xcode's `-only-testing` syntax selects test classes rather than source folders, so the literal brief selector `FondTests/Targeting` builds successfully but reports `Executed 0 tests`. To genuinely execute the focused suite, the verified command used explicit Task 3 test classes:

```sh
xcodebuild test -project Fond.xcodeproj -scheme Fond \
  -destination 'platform=iOS Simulator,name=iPhone 17 Pro' \
  -only-testing:FondTests/TargetEngineTests \
  -only-testing:FondTests/RestingEnergyEstimatorTests \
  -only-testing:FondTests/TargetStoreTests \
  -only-testing:FondTests/WeightTrendTests \
  -only-testing:FondTests/CalibrationEngineTests \
  CODE_SIGNING_ALLOWED=NO
```

Result: `Executed 42 tests, with 0 failures (0 unexpected)` and `** TEST SUCCEEDED **`.

## Files

- `Fond/Domain/Target.swift`
- `Fond/Stores/TargetStore.swift`
- `Fond/Targeting/TargetEngine.swift`
- `Fond/Targeting/WeightTrend.swift`
- `Fond/Targeting/CalibrationEngine.swift`
- `Fond/Targeting/RestingEnergyEstimator.swift`
- `FondTests/Targeting/TargetEngineTests.swift`
- `FondTests/Targeting/WeightTrendTests.swift`
- `FondTests/Targeting/CalibrationEngineTests.swift`

## Verified invariants

- Mifflin–St Jeor uses kilograms, centimeters, completed age in years, and the exact sex adjustment; unset sex, non-finite/non-positive profile dimensions, and future birth dates return `nil`.
- `GoalSettings.lossRatePoundsPerWeek` remains pounds/week. The target boundary converts it with `pounds × 3,500 / 7`; 0.25 and 2.0 lb/week produce 125 and 1,000 kcal/day deficits.
- Activity credit is `50%` of positive excess over baseline, never negative, and capped at 300 kcal.
- A pace strictly above 1% of smoothed body weight is aggressive. A target strictly below resting energy is `belowRestingFloor` and takes precedence over aggressive; equality is not below-floor.
- Weight measurements on the same day are reduced to their median before fitting. Theil–Sen uses all pairwise daily slopes, median intercept, and median absolute residual.
- Trend eligibility requires at least three daily weights, at least 14 days of span, no adjacent gap above 7 days, and residual at or below 1.5% of median weight. Seven-day and residual-equality boundaries pass; eight-day and residual-above-threshold boundaries fail.
- Calibration requires at least 14 explicitly complete days, sufficient finite weight evidence, eligible trend, and no anomaly, in that evidence-check order.
- Observed maintenance is `average confirmed intake − weekly weight change × 3,500 / 7`; negative weight change increases observed maintenance.
- Weekly maintenance adjustment is capped to ±100 kcal. Absolute raw changes strictly below 50 kcal hold; exactly 50 kcal applies.
- Daily targets upsert by local day. Calibration decisions round-trip and history is deterministic newest-first.

## Self-review

- Units were checked at every calculation boundary: profile kg/m → Mifflin kg/cm, goal and trend lb/week → kcal/day, calories remain `Double` kcal.
- Threshold operators were checked explicitly: goal range is closed `0.25...2.0`, aggressive is `> 1`, below-resting is `<`, gap is `<= 7`, residual is `<= 1.5%`, complete days is `>= 14`, and calibration hold is `abs(change) < 50`.
- The engines contain no mutable shared state and compile with `SWIFT_STRICT_CONCURRENCY = complete`.
- No UI, HealthKit querying, coaching, networking, or unrelated persistence work was added.

## Commit

`feat: calculate adaptive calorie targets` (this report is included in that commit).

## Concerns

- The brief's folder-shaped `-only-testing:FondTests/Targeting` selector executes zero XCTest cases under the generated Xcode project. Explicit class selectors are required for genuine focused execution; the latest 46-test result below is the acceptance evidence.

## Data-integrity follow-up

### RED

- Target validation test compilation failed because `TargetEngine.isValidForCalculation` did not exist, proving the new fail-loud validation boundary was absent.
- After adding that boundary, the focused calibration run executed 13 tests and the two new non-finite-evidence tests failed 18 assertions. NaN/infinite intake or maintenance produced `.adjusted`, non-nil non-finite observed maintenance, and ±100 kcal changes instead of holding.

### Fix

- `TargetEngine.calculate(_:)` now preconditions a single validation predicate covering every numeric input: maintenance, resting floor, loss rate, smoothed weight, current active energy, and baseline active energy. Energy/weight/floor values use positive or nonnegative checks according to their domain.
- `CalibrationEngine.decide(_:)` treats non-finite confirmed intake or current maintenance as `.anomaly` evidence and returns a zero-change hold with no observed-maintenance value.
- `TargetStore` coverage now verifies calibration decisions preserve both nil and non-nil `observedMaintenanceKcal` values.

### GREEN

The five explicit Task 3 class selectors were rerun with the command documented above.

Result: `Executed 46 tests, with 0 failures (0 unexpected)` and `** TEST SUCCEEDED **`.

Follow-up commit: `fix: reject invalid targeting evidence`.
