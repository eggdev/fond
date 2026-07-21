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
