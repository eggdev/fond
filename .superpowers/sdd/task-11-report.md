# Task 11 report

## Outcome

Task 11 is complete: Fond can export its local record as stable UTF-8 JSON or CSV, erase every Fond-owned local artifact through a retry-safe reset, apply an explicit source-image retention policy after confirmation, expose those controls in Settings, and present the existing product through one warm editorial design system with verified accessibility behavior.

No export or reset was run against real user data. Service tests used isolated in-memory databases and temporary directories. The Settings UI test used the deterministic UI-test database and files. Reset never calls HealthKit deletion APIs.

## Test-driven development record

The first focused service run was RED before production types existed: the compiler could not resolve `DataExporter`, `ResetService`, or `ImageRetentionPolicy`. The first Settings run was independently RED because `SettingsViewModel` did not exist. After implementation, the focused command was:

```bash
xcodebuild test -project Fond.xcodeproj -scheme Fond \
  -destination 'platform=iOS Simulator,id=5300E0C9-37A6-4B3C-9E7C-77FE06EC878C' \
  -only-testing:FondTests/DataExporterTests \
  -only-testing:FondTests/ResetServiceTests \
  -only-testing:FondTests/ImageRetentionPolicyTests \
  -only-testing:FondTests/SettingsViewModelTests
```

Result: **13 tests, 0 failures**: export 3, reset 2, image retention 4, Settings model 4.

The reset UI flow initially found a real product issue: the reset action existed in the accessibility tree but was not hittable because Settings nested a scrolling editorial scaffold around another scroll view. Settings now owns one direct `ScrollView`; the verified flow checks that lowercase `delete` does not enable reset, cancels and reopens the confirmation, types exact `DELETE`, resets, and observes onboarding.

## Export contract

### JSON

`fond-export.json` is atomically written UTF-8 JSON with sorted keys, pretty printing, unescaped slashes, schema version `1`, and UTC ISO-8601 timestamps with fractional seconds. The root keys are:

- `schemaVersion`
- `generatedAt`
- `preferences`
- `meals`
- `mealItems`
- `dailyTargets`
- `calibrationDecisions`
- `healthObservations`
- `dayCompleteness`
- `recipes`
- `recipeItems`

The snapshot is read in one GRDB read transaction. Every collection has an explicit deterministic sort. Only confirmed meals and their items are emitted. Target calculation versions, analysis schema versions, calibration reasons/evidence, completeness, canonical stored health units, goal pace, display units, image policy, and recipe ordering are preserved.

### CSV

Nine atomically written UTF-8 files use RFC-compatible quoting, LF line endings, stable file order, stable row order, and these exact headers:

```text
calibration-decisions.csv
id,decided_at,reason,observed_maintenance_kilocalories,applied_change_kilocalories,calculation_version,evidence_snapshot_id,evidence_through_local_day

daily-targets.csv
local_day,maintenance_kilocalories,resting_floor_kilocalories,desired_deficit_kilocalories,active_energy_baseline_kilocalories,activity_credit_kilocalories,target_kilocalories,weekly_body_weight_percent,safety,calculation_version,calibration_decision_id,calibrated_at

day-completeness.csv
local_day,is_complete,marked_at

health-observations.csv
id,metric,start_at,end_at,value,unit,source_bundle,source_device,local_day

meal-items.csv
id,meal_id,position,name,amount,unit,kilocalories,protein_grams,carbohydrate_grams,fat_grams,confidence

meals.csv
id,consumed_at,local_day,mode,confirmed_at,total_kilocalories,analysis_schema_version

preferences.csv
display_units,loss_rate_pounds_per_week,image_retention_policy

recipe-items.csv
id,recipe_id,position,name,amount,unit,kilocalories,protein_grams,carbohydrate_grams,fat_grams

recipes.csv
id,name,created_at,updated_at
```

Privacy review: neither JSON nor CSV contains `imageRelativePath`, binary image bytes, pending-analysis payloads, App Attest key identifiers, settings blobs, or database internals. Tests seed a private image filename and assert that it is absent from both formats. A dedicated regression test also proves CSV formula prefixes (`=`, `+`, `-`, `@`, tab, carriage return) are neutralized only in user-controlled free-text columns while the JSON record remains unchanged.

## Reset state machine and recovery

`ResetCoordinator` is an actor, so concurrent reset requests serialize. Its ordered teardown is:

1. Close the GRDB writer once and permanently mark it closed.
2. Remove the SQLite main file.
3. Remove SQLite `-wal`.
4. Remove SQLite `-shm`.
5. Remove the app-private meal image directory.
6. Clear the app's UserDefaults persistent domain.
7. Delete the App Attest key identifier from Keychain.

Missing files count as success. If any ordered removal, settings clear, or key deletion fails after database close, the call throws at that exact stage; a retry skips database close, repeats already-completed idempotent operations, and finishes the remaining teardown. Because the GRDB pool is closed before any SQLite unlink, neither the open process nor a retry can recreate the database. Unit tests inject failure at every ordered interruption point, prove exact prefix ordering and retry completion, prove post-close reads fail, and verify an external sentinel representing Health data is untouched.

After successful reset, app dependencies are rebuilt and the root router returns to onboarding. If dependencies cannot reopen, Fond reports that local data was removed and directs an app restart rather than resurrecting old state.

## Image retention transaction

`ImageRetentionPolicy` has two stored values: `retain` (the default) and `deleteAfterConfirmation`.

On confirmation, `MealStore` first reads pending-analysis status. Pending, processing, awaiting-manual-retry, and failed analyses continue to reference and retain their source image regardless of the preference. For an eligible completed image under delete-after-confirmation:

1. Build the confirmed meal with `imageRelativePath = nil`.
2. In one database transaction, validate and save meal/items and delete only the completed queue row.
3. Commit that transaction.
4. Attempt filesystem deletion afterward.

A database failure leaves the image and pending reference unchanged. A filesystem failure leaves an unreferenced file, never a dangling database reference; queue orphan reconciliation can retry its removal. Path containment validation prevents deletion outside the app-private image directory. Four tests cover default retention, successful delete-after-confirmation, transactional rollback, and pending/failed preservation.

## Settings behavior

Settings exposes:

- Apple Health availability with an explanation that Health data is read but never deleted.
- Goal pace using the existing allowed loss-rate domain values.
- Imperial/metric display units.
- Retain/delete-after-confirmation source-image policy.
- JSON + CSV local export through a share sheet only after files exist.
- Irreversible reset behind exact, case-sensitive typed `DELETE`.

Goal, unit, and image-policy changes persist through `SettingsStore`. Reset errors remain on screen with a retry-safe message. The share sheet is only presented for non-empty file URLs and was not outwardly exercised.

## Editorial design and accessibility

One semantic system now supplies adaptive paper/elevated-paper/ink/secondary-ink/moss/terracotta/error/rule colors, spacing/radius/type conventions, editorial scaffolding/cards, primary actions, confidence badges, and adaptive metric rows. Capture, confirmation, manual entry, History, Today, Trends, onboarding, Settings, and shared controls use this vocabulary rather than a parallel card-grid style.

Accessibility work includes:

- 44-point minimum hit targets and 54-point primary actions.
- Semantic headings, explicit action labels/hints, confidence labels, and combined reading order where appropriate.
- Dynamic metric rows that stack at accessibility sizes.
- Text allowed to wrap vertically instead of clipping.
- Sticky capture/confirmation actions in safe-area insets so XXXL never hides the main action.
- Direct single-scroll Settings hierarchy and interactive keyboard dismissal.
- Accessible textual chart summary alongside the visual chart.
- Deterministic Reduce Motion launch coverage.
- Adaptive dark/light palette and high-contrast primary CTA foreground/background pairing.

## Visual matrix and critique

The deterministic UI matrix captured and inspected **84 required screenshots** under `.superpowers/sdd/task-11-screenshots/`, plus one final typed-reset confirmation capture:

- Devices: iPhone SE (3rd generation), iPhone 17 Pro, iPhone 17 Pro Max.
- Screens: Today, capture, confirmation, History, Trends, onboarding, Settings.
- Appearance: light and dark.
- Type size: default and accessibility XXXL.

Calculation: `3 devices × 7 screens × 2 appearances × 2 sizes = 84`.

Observed defects were corrected and recaptured:

1. Capture's primary camera action scrolled offscreen at XXXL; it now lives in the capture safe-area inset.
2. Settings reset was inaccessible after nested scroll gestures; Settings now has one scroll owner and the reset is hittable.
3. Simulator-global appearance leaked into nominal light captures; the UI test now sets `XCUIDevice.shared.appearance` for every configuration before launch.
4. Adaptive light ink made dark-mode CTA text too light against cream; primary actions now use a dedicated dark ink on cream in dark mode and cream on ink in light mode.
5. Today's “Complete days make calibration possible.” guidance truncated at default size; guidance text now has vertical fixed sizing and wraps.

Final inspection found no clipped glyphs, hidden required actions, low-contrast CTAs, accidental generic card grid, or keyboard-obscured reset input. XXXL screens intentionally scroll; content and actions remain reachable, and Today/History/Trends have one full floating-tab height of scroll-content clearance. `iphone-17-pro-light-default-settings-reset-confirmation.png` records the exact-`DELETE` enabled destructive state; `debug-settings-reset-position.png` records the pre-fix Settings position. Neither is one of the 84 matrix captures.

## Final verification

Focused Task 11 services/model:

```bash
xcodebuild test -project Fond.xcodeproj -scheme Fond \
  -destination 'platform=iOS Simulator,id=5300E0C9-37A6-4B3C-9E7C-77FE06EC878C' \
  -only-testing:FondTests/DataExporterTests \
  -only-testing:FondTests/ResetServiceTests \
  -only-testing:FondTests/ImageRetentionPolicyTests \
  -only-testing:FondTests/SettingsViewModelTests
```

Result: **13/13 passed**.

Focused reset and floating-tab UI flows:

```bash
xcodebuild test -project Fond.xcodeproj -scheme Fond \
  -destination 'platform=iOS Simulator,id=5300E0C9-37A6-4B3C-9E7C-77FE06EC878C' \
  -only-testing:FondUITests/FondUITests/testSettingsRequiresExactTypedDeleteAndReturnsToOnboarding \
  -only-testing:FondUITests/FondUITests/testScrollableTabContentCanClearTheFloatingTabBar
```

Result: **2/2 passed**. The first flow proves lowercase text cannot enable reset, cancel/reopen is safe, exact `DELETE` enables the action, and success returns to onboarding. The second proves Today, History, and Trends content can scroll at least one complete floating-tab height clear of the tab bar.

Full unit + UI suite:

```bash
xcodebuild test -project Fond.xcodeproj -scheme Fond \
  -destination 'platform=iOS Simulator,id=5300E0C9-37A6-4B3C-9E7C-77FE06EC878C'
```

Result: **199/199 passed** — 176 unit tests and 23 UI tests, 0 failures; `TEST SUCCEEDED`.

Generic simulator build:

```bash
xcodebuild build -project Fond.xcodeproj -scheme Fond \
  -destination 'generic/platform=iOS Simulator'
```

Result: **BUILD SUCCEEDED** for arm64 and x86_64 simulator architectures.

Physical-device query:

```bash
xcrun devicectl list devices
```

Two registered iPhones were listed, but both were `unavailable` (iPhone 16 Pro and iPhone13,4). Per the brief, no physical-device installation or walkthrough was attempted; this is the only remaining environment gap.

## Files

Created:

- `Fond/Design/FondTheme.swift`
- `Fond/Design/Components/{EditorialCard,PrimaryActionButton,ConfidenceBadge,MetricRow}.swift`
- `Fond/Export/DataExporter.swift`
- `Fond/Reset/ResetService.swift`
- `Fond/Features/Settings/{SettingsView,SettingsViewModel}.swift`
- `FondTests/Export/DataExporterTests.swift`
- `FondTests/Reset/{ResetServiceTests,ImageRetentionPolicyTests}.swift`
- `FondTests/Features/SettingsViewModelTests.swift`
- `.superpowers/sdd/task-11-report.md`

Integrated existing app, store, security, Health availability, capture/confirmation, onboarding, Today, History, Trends, and UI-test files required by Task 11. `.serena/` and unrelated Task 7 screenshot changes remain outside the Task 11 commit.

## Commit

Commit message: `feat: finish private calorie tracking experience`
