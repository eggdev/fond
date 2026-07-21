# Task 4 Report

## RED

Command:

```text
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -only-testing:FondTests/Health CODE_SIGNING_ALLOWED=NO
```

Result: exit 65 before production implementation. Compilation failed for the expected missing Task 4 contracts, including `HealthObservation`, `HealthMetric`, and `HealthDataClient`.

A later focused RED cycle for explicit profile-read denial also exited 65 because `HealthSyncSnapshot.profileStatus` did not yet exist. The new test then passed after profile unavailability was modeled without blocking metric import.

## GREEN

The brief's directory-shaped selector compiled successfully but selected 0 XCTest tests, so it was not treated as test evidence. The genuinely executing focused command was:

```text
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -only-testing:FondTests/HealthSyncServiceTests -only-testing:FondTests/HealthAggregatorTests CODE_SIGNING_ALLOWED=NO
```

Result: `** TEST SUCCEEDED **`; 22 tests executed, 0 failures.

- `HealthAggregatorTests`: 11 tests, 0 failures.
- `HealthSyncServiceTests`: 11 tests, 0 failures.

Coverage includes:

- 56-local-day historical request window.
- Persisted anchors on refresh with no start date.
- Addition, deletion, and next-anchor commit in one GRDB transaction.
- Rollback of additions, deletions, and anchor advancement when a store validation fails.
- Deletion-only reconciliation and anchor advancement.
- Metric mismatch rejection without anchor advancement.
- Explicit authorization denial, unsupported metric, profile-read denial, and no-data states. Empty results are not interpreted as proof of read authorization denial.
- Observer callbacks used only as refresh hints.
- Canonical kg, ratio, m, kcal, and seconds values, including imperial/metric HealthKit conversion.
- Source-reconciled active/basal energy, preferred-source sleep merging, missing basal energy, Withings weight, InBody body fat, Oura/Apple overlapping sleep, DST intervals, and partial-current-day exclusion.
- Latest 28 valid completed days selected for baseline derivation.

## Live HealthKit compile and configuration

Command:

```text
xcodebuild build -project Fond.xcodeproj -scheme Fond -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO
```

Result: `** BUILD SUCCEEDED **` for the arm64 iPhoneOS SDK. This compiled `HealthKitClient` with Swift 6 and `SWIFT_STRICT_CONCURRENCY=complete`, including secure `HKQueryAnchor` archive bridging, `HKAnchoredObjectQuery`, deletion mapping, and `HKObserverQuery` registration.

The existing HealthKit entitlement and `NSHealthShareUsageDescription` remain present and unchanged. No cloud or personal-data egress was added. The build emitted only the pre-existing app-shell warnings for interface orientations and launch configuration, plus skipped AppIntents metadata extraction.

## Physical iPhone verification

`xcrun devicectl list devices` found two registered iPhones, but both were in the `unavailable` state. No already-connected signed iPhone was available. Therefore permission prompting, Apple Health count/latest-date comparison for weight/active/basal/sleep, and denied-read-type behavior remain physically unverified; no simulator result is presented as a substitute.

## Commit

Commit message: `feat: import health history from HealthKit`

## Follow-up review hardening

The initial implementation commit was independently reviewed. The follow-up used focused RED/GREEN cycles for the reported gaps:

- **Canonical conversion RED:** a HealthKit quantity test using a body-fat input of `0.23` failed because the adapter divided it by 100 and produced `0.0023`. The conversion now preserves HealthKit's ratio representation; the isolated test passed afterward.
- **Source identity RED:** aggregation tests requiring a stable per-device source stream initially did not compile because `HealthSource` and `HealthObservation.sourceDevice` did not exist. The domain model, HealthKit adapter, GRDB schema, and aggregation selection now carry a stable source-bundle plus source-device stream identity. A `v2-health-source-device` migration gives legacy rows a deterministic bundle-derived stream, verified by migrating a v1 database in a focused test.
- **Sync recovery RED:** fake-client tests for a rejected persisted anchor and for one malformed metric batch initially did not compile against the missing recovery contract. `HealthSyncService` now clears only a rejected metric's anchor, retries that metric once with the bounded 56-day history window, contains metric-specific store validation failures, and continues syncing other metrics.

Final focused command:

```text
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -only-testing:FondTests/HealthSyncServiceTests -only-testing:FondTests/HealthAggregatorTests CODE_SIGNING_ALLOWED=NO
```

Final result: `** TEST SUCCEEDED **`; 29 tests executed with 0 failures (`HealthAggregatorTests` 15/15, `HealthSyncServiceTests` 14/14). This includes same-bundle/different-device overlap reconciliation, disjoint selected-stream addition, source-device round-trip and v1 migration, invalid-anchor self-healing, bounded nil-anchor fetches, metric-local store failure isolation, authorization/no-data distinctions, atomic deletion/anchor behavior, and the original aggregate fixtures.

The final generic arm64 iPhoneOS build also returned `** BUILD SUCCEEDED **` under Swift 6 strict concurrency. The implementation-specific unused-result warning was removed; remaining build warnings are the pre-existing app-shell/AppIntents warnings already noted above. Physical-device status is unchanged: both registered iPhones were unavailable, so no physical permission/import-count verification was claimed.

Follow-up commit message: `fix: harden health synchronization`

## Migration-count regression follow-up

Adding `v2-health-source-device` correctly increases GRDB's applied migration count from one to two. The two pre-existing database tests still asserted one. RED was verified with an explicit `AppDatabaseTests` run: 3 tests executed, 2 failures, each reporting `Optional(2)` versus `Optional(1)`. Both assertions now use the named `expectedMigrationCount = 2`; the migration behavior itself was not changed.

Combined GREEN command:

```text
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -only-testing:FondTests/AppDatabaseTests -only-testing:FondTests/HealthSyncServiceTests -only-testing:FondTests/HealthAggregatorTests CODE_SIGNING_ALLOWED=NO
```

Result: `** TEST SUCCEEDED **`; 32 tests executed with 0 failures (`AppDatabaseTests` 3/3, `HealthAggregatorTests` 15/15, `HealthSyncServiceTests` 14/14).
