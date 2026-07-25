---
title: 'Streamline meal capture lifecycle and verification'
type: 'refactor'
created: '2026-07-24'
status: 'done'
baseline_commit: '00e5581310af49243312372c70cd83852b1d68cf'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Fond has one user concept, meal capture, but submission, durable retry, scene recovery, confirmation, image retention, and test substitution are owned by different modules. UI and physical verification also reuse live storage locations, so realistic checks can erase or pollute personal meals.

**Approach:** Establish a single meal-capture lifecycle used by every composition, give verification runs structurally separate storage, and centralize durable queue transitions so legal state is defined once rather than reconstructed in independent SQL paths.

## Boundaries & Constraints

**Always:** Keep the existing user-visible capture, retry, correction, relaunch, manual-entry, barcode, recipe, and confirmation behavior. Use the same lifecycle implementation in live, UI-test, and physical-acceptance compositions; only adapters and storage identity may differ. Preserve App Attest, gateway, image-retention, correction-ownership, lease/CAS, and transaction guarantees. Verification state must survive an intentional relaunch within one scenario and must never share the personal database or meal-image directory.

**Ask First:** Any migration that can discard existing meal or pending-analysis data; any user-visible workflow change; any weakening of the physical release gate or App Attest coverage.

**Never:** Keep parallel test business logic in SwiftUI views; select a successful fake in production; add compatibility shims or duplicate lifecycle APIs; reset or mutate personal storage from tests; change the analyzer/gateway contract; broaden into unrelated nutrition, HealthKit, or visual redesign work.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|---------------|----------------------------|----------------|
| Personal launch | Normal app composition with existing meals | Uses the personal SQLite and image root unchanged | Existing data remains readable |
| UI verification | UI-test composition, including terminate/relaunch | Uses a disposable verification root consistently for that scenario | Reset deletes only verification state |
| Physical acceptance | Release acceptance composition against live gateway | Uses disposable acceptance state while retaining real App Attest and gateway adapters | Script terminates the acceptance run without touching personal meals |
| Analysis success | Meal or label image/description | One lifecycle owns enqueue, candidate load, correction, confirmation, and image policy | Candidate remains untrusted until confirmation |
| Retry/recovery | Offline, expired lease, stale worker, or relaunch | One lifecycle schedules or resumes exactly once and preserves the request ID | Stale workers cannot commit; exhausted retries require user action |
| Alternate capture | Manual, barcode, or recipe candidate | Confirmation persists through the same lifecycle owner | Invalid input remains editable and unsaved |

</frozen-after-approval>

## Code Map

- `Fond/Database/AppDatabase.swift` -- database location construction and migrations.
- `Fond/App/AppDependencies.swift` -- live, UI-test, and acceptance composition roots.
- `Fond/App/FondApp.swift` -- process-level composition selection.
- `Fond/Features/Capture/MealCaptureLifecycle.swift` -- new deep owner for capture orchestration and confirmation.
- `Fond/Analyzer/PendingAnalysisQueue.swift` -- durable work engine and lease-protected persistence.
- `Fond/Analyzer/AnalysisRetryCoordinator.swift` -- scheduling behavior to become lifecycle-internal.
- `Fond/Features/Capture/AnalysisViewModel.swift` -- presentation state over the lifecycle.
- `Fond/App/MainTabView.swift` -- activation and capture presentation caller.
- `Fond/Features/Capture/CaptureView.swift` -- camera/library input and recipe use.
- `Fond/Features/Capture/BarcodeViewModel.swift` and `MealEditorViewModel.swift` -- alternate confirmation callers.
- `FondTests/Analyzer/PendingAnalysisQueueTests.swift` and `FondTests/Features/AnalysisViewModelTests.swift` -- durable and presentation contracts.
- `FondUITests/DeterministicJourneyUITests.swift` and `deploy/dgx/accept-private-inference-release.sh` -- relaunch and physical verification surfaces.

## Tasks & Acceptance

**Execution:**
- [x] `Fond/Database/AppDatabase.swift`, `Fond/App/AppDependencies.swift`, `Fond/App/FondApp.swift`, and acceptance/UI harnesses -- introduce explicit personal versus disposable storage identity at composition time; remove verification dependence on live paths.
- [x] `Fond/Analyzer/PendingAnalysisQueue.swift` and migrations/tests -- represent durable states and route claim, completion, failure, and retry through one transition writer while preserving atomic guards.
- [x] `Fond/Features/Capture/MealCaptureLifecycle.swift`, `AnalysisRetryCoordinator.swift`, `AnalysisViewModel.swift`, `MainTabView.swift`, and alternate capture callers -- move scheduling, recovery, correction, and confirmation ownership behind one lifecycle and remove direct orchestration from views.
- [x] Focused unit/UI/script coverage -- prove every matrix row and retain existing race, retry, retention, and App Attest contracts.

**Acceptance Criteria:**
- Given personal meals exist, when any automated or physical verification scenario runs and exits, then the personal database and meal-image directory are byte-for-byte untouched.
- Given an analyzed, manual, barcode, or recipe meal, when it is confirmed, then persistence is performed by the same lifecycle owner with source-appropriate cleanup.
- Given concurrent or relaunched pending work, when processing resumes, then one legal durable transition wins and stale work cannot overwrite the result.
- Given the app changes active/background state, when capture work is eligible, then lifecycle activation owns reconciliation and scheduling without `MainTabView` coordinating queue details.

## Spec Change Log

- 2026-07-24: Implemented the approved storage isolation, durable transition, lifecycle ownership, and verification cutover without changing frozen intent.
- 2026-07-25: Physical acceptance passed after separating `devicectl` options from Fond launch arguments with `--`.

## Design Notes

The module boundary is the complete meal-capture lifecycle, not a new facade that forwards every old method. UI owns presentation and image-picker mechanics. The lifecycle owns durable intent from submission through confirmation. Queue SQL and filesystem/network implementations remain adapters or lifecycle internals. Verification uses the same lifecycle with a different storage identity and deterministic external adapters.

## Verification

**Commands and results:**
- `xcodebuild -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' test CODE_SIGNING_ALLOWED=NO -only-testing:FondTests/TodayViewModelTests -only-testing:FondTests/HistoryViewModelTests -only-testing:FondTests/AnalysisViewModelTests -only-testing:FondTests/PendingAnalysisQueueTests` -- passed: 38 tests, 0 failures.
- `xcodebuild -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' test CODE_SIGNING_ALLOWED=NO -only-testing:FondTests` -- passed: 242 tests, 0 failures.
- `xcodebuild -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' test CODE_SIGNING_ALLOWED=NO -only-testing:FondUITests/DeterministicJourneyUITests/testFixtureBackedJourneyPersistsThroughSimulatedOfflineRecoveryExportsAndResets` -- passed: one end-to-end manual, label, offline retry, confirmation, export, reset, and relaunch journey.
- `bash deploy/dgx/test/runtime-scripts.test.sh` -- passed: model, Compose, gateway, deterministic-deployment, test-double, and release-eligibility contracts.
- `FOND_DGX_SSH_TARGET=<private-dgx> FOND_IPHONE_DEVICE_ID=<physical-iphone> bash deploy/dgx/accept-private-inference-release.sh` -- passed: production App Attest, two uncached Nemotron requests, offline retention/manual fallback, reconnect retry, run-scoped storage purge, and normal personal relaunch. Receipt: `deploy/dgx/evidence/private-inference-release-20260725T011835Z.json`.
- `xcodebuild -project Fond.xcodeproj -scheme Fond -configuration Release -destination 'generic/platform=iOS Simulator' build CODE_SIGNING_ALLOWED=NO` -- passed.
- `swiftlint lint --strict --quiet Fond/Features/Capture/MealCaptureLifecycle.swift Fond/Capture/CameraPicker.swift Fond/Database/AppDatabase.swift Fond/App/FondApp.swift Fond/Features/Capture/MealEditorViewModel.swift Fond/Features/Capture/ManualMealEditor.swift` -- passed.

## Suggested Review Order

**Lifecycle ownership**

- Start here: one domain owner spans submission, recovery, correction, and confirmation.
  [`MealCaptureLifecycle.swift:10`](../Fond/Features/Capture/MealCaptureLifecycle.swift#L10)

- Manual saves leave the main actor while rejecting duplicate in-flight commits.
  [`MealEditorViewModel.swift:75`](../Fond/Features/Capture/MealEditorViewModel.swift#L75)

- Camera behavior is now an injected adapter, not a view-only test fork.
  [`CameraPicker.swift:10`](../Fond/Capture/CameraPicker.swift#L10)

**Storage and durable state**

- Storage identity separates personal roots from disposable verification roots at construction.
  [`AppDatabase.swift:27`](../Fond/Database/AppDatabase.swift#L27)

- Physical acceptance composes real gateway adapters against disposable local state.
  [`AppDependencies.swift:78`](../Fond/App/AppDependencies.swift#L78)

- Legal queue states live in one value before guarded persistence.
  [`PendingAnalysisQueue.swift:406`](../Fond/Analyzer/PendingAnalysisQueue.swift#L406)

- One transition writer retains claim, lease, retry, and completion compare-and-swap guards.
  [`PendingAnalysisQueue.swift:533`](../Fond/Analyzer/PendingAnalysisQueue.swift#L533)

- Physical cleanup explicitly purges the run-scoped root before uninstalling.
  [`accept-private-inference-release.sh:64`](../deploy/dgx/accept-private-inference-release.sh#L64)

**Behavioral proof**

- Storage relaunch tests prove stable disposable roots without touching personal paths.
  [`AppDatabaseTests.swift:8`](../FondTests/Database/AppDatabaseTests.swift#L8)

- Concurrency coverage proves a suspended manual save cannot commit twice.
  [`TodayViewModelTests.swift:92`](../FondTests/Features/TodayViewModelTests.swift#L92)

- End-to-end UI coverage exercises manual, label, offline retry, reset, and relaunch.
  [`DeterministicJourneyUITests.swift:7`](../FondUITests/DeterministicJourneyUITests.swift#L7)
