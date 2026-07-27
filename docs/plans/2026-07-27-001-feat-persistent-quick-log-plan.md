---
title: "feat: Add persistent quick meal logging"
type: feat
status: active
date: 2026-07-27
deepened: 2026-07-27
---

# feat: Add persistent quick meal logging

## Summary

Make natural-language meal logging Fond's default action without replacing its native information architecture. Live Today opens with a persistent composer in place of the tab bar; scrolling or leaving the live day restores the native tabs and a compact Log affordance. Description submissions become durable pending meals that resolve inline, auto-confirm atomically, update the day once, and remain editable or undoable.

---

## Problem Frame

Fond's merged capture surface exposes Photo, Scan, Describe, Label, and Search clearly, but description logging still requires the user to tap Log, choose Describe, enter text, wait inside a full-screen capture flow, and explicitly confirm before the day changes. The interaction reference at `https://x.com/anshuc/status/2081185524199674196` demonstrates the higher-leverage product idea: keep natural-language input beside the daily ledger so logging starts immediately and analysis feels like a state change in Today rather than a separate task.

This plan applies that behavior to the existing brass-on-dark interface without adopting the reference's food imagery or rebuilding Today as a chat transcript. It preserves the four native tabs, the existing durable analysis queue, confirmed-meal totals, capture methods, and logged-meal editor. The functional change is intentionally narrow but crosses three load-bearing seams: conditional tab-bar visibility, durable analysis state, and the current confirm-before-persist rule.

The active UI rework plan remains the visual baseline. This is a follow-up feature plan against the implemented repository state, not an amendment to that broader plan.

---

## Requirements

**Bottom chrome and navigation**

- R1. When the app opens on the live Today screen at its top position, a full `What did you eat?` composer replaces the visible tab bar without automatically raising the keyboard.
- R2. A deliberate downward scroll restores the regular native tab bar and compact Log affordance; returning to the live Today's top position restores the full composer.
- R3. While the user remains on the live Today root, the composer stays present while its text field is focused and focus takes precedence over scroll-driven chrome changes only. Scrolling may dismiss the keyboard interactively, but must not destroy the field or its draft mid-edit. Selecting another tab, a non-live date, or a Today detail dismisses focus without clearing the draft and restores native chrome under R4.
- R4. Trends, Plan, Library, Today detail destinations, and non-live dates always retain the native tab bar plus compact Log affordance.
- R5. Tapping compact Log is one idempotent action that returns to Today, selects the live date, returns the Today root to its top position, reveals the full composer, and requests input focus without resetting another tab's navigation state.
- R6. Hiding and showing bottom chrome preserves native tab selection, native accessibility semantics, and the current Liquid Glass tab treatment. Fond does not introduce a custom tab container.

**Text and alternate inputs**

- R7. The composer owns one in-memory draft across tab, date, scroll, focus, and alternate-capture presentation changes. Only a durably accepted text submission clears it.
- R8. Empty or whitespace-only text cannot submit. Submission is single-flight per draft so repeated taps cannot create duplicate meals.
- R9. A leading native menu exposes Photo, Scan, Nutrition Label, and catalog Search. Each action opens its existing flow directly rather than landing on an intermediate mode choice.
- R10. Describe is removed from the merged Capture mode selector. The persistent composer becomes Fond's only new-description entry point; legacy pending descriptions remain recoverable.
- R11. Photo, Scan, Nutrition Label, catalog Search, saved recipe, and existing logged-meal editing behavior keep their current confirmation and persistence contracts.

**Durable quick-log lifecycle**

- R12. A successful send atomically stores the meal shell, original timestamp and local day, canonical normalized description, quick-log auto-confirm policy, and pending analysis request before the draft clears.
- R13. Confirmation policy is fail-closed: it is non-null, constrained to known values, and defaults to confirmation-required for existing rows, non-quick-log submissions, null/unknown values, and decoding failures. Installing this feature must never auto-confirm a description created by an earlier app version.
- R14. Pending quick logs appear inline immediately after the durable transaction commits and expose distinct analyzing, automatic-retry, manual-retry-required, and cancellation states. Analyzer processing starts separately through the existing coordinator; pending and failed rows contribute no calories or macros.
- R15. A valid analyzer result for a quick log atomically writes its items, validates finite non-negative nutrition, changes exactly one pending meal to confirmed, records an exact calorie range and confirmation time, and only then changes exactly one leased request to completed. Any failed precondition rolls back the whole transition, so totals include the meal exactly once or not at all.
- R16. A quick-log result never opens the full-screen analysis recovery surface. Recovery filters to confirmation-required policy before ordering candidates; relaunch restores unresolved quick logs inline, while photo, label, and legacy text requests retain existing recovery behavior.
- R17. Retry reuses the same meal and request identity. Cancelling or deleting an unresolved quick log advances UI state only after deletion commits and prevents a leased or stale worker from resurrecting or confirming it.
- R18. Multiple quick logs may be pending concurrently. The combined ledger uses one total order—original `consumedAt` descending, then stable meal ID descending—across unresolved and confirmed rows, and each pending-to-confirmed transition retains the meal's stable identity without reordering through one transaction-consistent ledger snapshot.
- R19. The local day and timestamp are fixed when the durable submission commits. Retry, completion after midnight, or a later time-zone change cannot silently move the meal; the date rail keeps unresolved earlier-day work discoverable on its attributed day.

**Inline resolution, Undo, and accessibility**

- R20. A pending row resolves in place into the ordinary confirmed meal row without duplication, disappearance, regression to a stale pending state, or a transient double-count. The resolved row uses the existing logged-meal editor for optional correction.
- R21. Each quick-log confirmation observed after a pending state while the app shell is active produces one meal-bound Undo opportunity. Initial observation of an already-confirmed historical row must not produce a stale Undo toast.
- R22. Concurrent confirmations queue their Undo opportunities rather than silently replacing one another. Cancel and Undo advance only after deletion succeeds; failure retains the meal-bound action. Successful Undo deletes exactly its bound meal and refreshes the existing Today, date-rail, Plan, and Library read models.
- R23. The composer, state rows, tool menu, compact Log control, and chrome transition remain usable with VoiceOver, Switch Control, keyboard navigation, and accessibility Dynamic Type. A nonvisual Show Tabs action prevents hidden navigation from becoming a trap.
- R24. With Reduce Motion enabled, chrome and row transitions use opacity or immediate state replacement instead of large movement. No new food images, generated assets, or image-dependent layout enter the feature.

---

## Acceptance Examples

- AE1. **Live launch:** Given Today is selected on the live date and the scroll is at the top, when the app becomes usable, then the full composer is visible, the keyboard remains dismissed, and the tab bar is replaced.
- AE2. **Chrome transition:** Given the full composer is visible and unfocused, when the user scrolls Today beyond the hide threshold, then the native four-tab bar and compact Log appear once; when the user returns to the top, the composer returns without losing its draft.
- AE3. **Compact return:** Given the user is on Trends, a historical date, or a Today detail screen, when they tap compact Log, then Fond returns to live Today at the top and focuses the same composer in one navigation action.
- AE4. **Successful quick log:** Given the user sends `turkey sandwich and an apple`, when the local transaction commits, then the draft clears and a pending row appears. When analysis succeeds, that row becomes one confirmed meal, calories/macros update once, and an Undo opportunity appears without a confirmation screen.
- AE5. **Local write failure:** Given the database cannot commit the pending meal and request, when the user taps Send, then no orphan meal or request exists, the draft remains intact, and Send becomes available for retry.
- AE6. **Offline and relaunch:** Given a quick log is saved while offline, when the app relaunches, then the description remains inline in retry state and no full-screen capture recovery opens. When retry later succeeds, the original row confirms on its original local day.
- AE7. **Cancellation race:** Given a quick log is processing and the user cancels it while a worker still holds a lease, when that worker returns, then the deleted meal remains deleted and the result cannot reappear or affect totals.
- AE8. **Legacy safety:** Given an older confirmation-required text request exists before migration, when the app upgrades and analysis completes, then the request still enters the existing confirmation recovery flow rather than auto-logging.
- AE9. **Alternate input:** Given the full composer is visible, when the user chooses Photo, Scan, Label, or Search from the leading menu, then Fond opens that existing flow directly; cancelling returns with the text draft unchanged.
- AE10. **Concurrent results:** Given two quick logs are pending and confirm close together, when their database transitions arrive, then both meals appear once and both Undo opportunities remain reachable in completion order.

---

## Key Technical Decisions

- **Keep the native `TabView`, but own both native chrome layers explicitly.** The full composer is Today-owned bottom chrome; the compact Log control remains the tab view's bottom accessory. Fond raises its floor to iOS 26.1 so `tabViewBottomAccessory(isEnabled:content:)` can remove the accessory host and its safe-area reservation when the composer replaces the tabs. `MainTabView` controls tab-bar visibility and accessory enablement together, and uses `never` minimization so iOS does not create a competing third chrome state.

- **Derive chrome from a small explicit state machine.** Selected tab, selected local day, Today root/detail state, composer focus, and top/scrolled geometry determine the visible chrome. Today reports a reduced top-versus-scrolled value rather than streaming raw offsets into the app shell. Separate hide/show thresholds and scroll-phase gating prevent jitter around zero.

- **Use current scroll APIs, not a geometry preference chain.** `onScrollGeometryChange` supplies top position, and `onScrollPhaseChange` distinguishes user interaction from programmatic movement. `ScrollViewReader` follows the repository's `DateRail` pattern for the compact-Log return-to-top action.

- **Make compact Log a shell-owned navigation intent.** One generation-tagged intent coordinates tab selection, live-day selection, Today root restoration, top-anchor availability, scrolling, and focus. Repeated taps coalesce onto the latest generation. Today exposes explicit root/reset acknowledgement instead of asking the shell to infer private destination state.

- **Persist one fail-closed quick-log policy and one canonical text value.** Pending analysis gains a constrained auto-confirm versus confirmation-required policy. For quick logs, the existing normalized `hints` value is both display text and analyzer input; Fond does not persist a second copy. Migration defaults every pre-existing row to confirmation-required. Only the exact persisted auto-confirm token may select the automatic path; null, unknown, malformed, or undecodable values materialize as confirmation-required in snapshot decoding, recovery selection, and terminal result application.

- **Separate durable acceptance from analyzer execution.** The quick-log acceptance boundary returns as soon as the meal/request transaction commits. Draft clearing and pending-row publication are tied to that result; analyzer processing is triggered asynchronously through the existing retry coordinator. Network duration can no longer hold the composer submission open or skip the visible pending phase.

- **Auto-confirm inside one queue transaction.** The queue validates the result before any terminal write, changes the pending meal and its items first, and marks the leased request completed only when the meal compare-and-swap succeeds. Confirmation-required requests continue to end at `awaitingConfirmation`. Cancellation, retry replacement, and stale-worker completion share the same guarded transition rules.

- **Use one transaction-consistent Today ledger projection.** A single GRDB read returns confirmed meals, confirmed-only totals, and unresolved quick-log rows for the selected day. Stable meal IDs make pending-to-confirmed handoff monotonic without coordinating two independently delivered UI observations. `TodayViewModel` owns this read model; `QuickLogViewModel` owns draft and commands, not a second row source.

- **Keep completion events lifecycle-scoped and session-based.** The shell-lived quick-log model observes request/meal transitions only to enqueue Undo: a request first seen nonterminal and later confirmed may emit once; a row first seen confirmed establishes baseline state. Completed request rows keep the queue's existing retention, while the observer bounds its seen set to the shell lifetime and never regresses a confirmed meal on stale delivery.

- **Description logging cuts over cleanly.** The Capture screen loses its Describe mode and external callers can open the remaining capture routes directly. Legacy text analysis presentation stays readable for old confirmation-required requests, but Fond does not keep two ways to start a new description.

- **Submission day is immutable and visible.** The queue's meal-shell transaction remains the authority for `consumedAt` and `localDay`. The Today ledger and date-rail summary expose unresolved quick logs on that original day; completion never re-buckets them.

---

## High-Level Technical Design

### Component and data flow

```mermaid
flowchart TB
  USER[User] --> CHROME[Today bottom chrome]
  CHROME -->|send text| QVM[QuickLogViewModel]
  CHROME -->|Photo / Scan / Label / Search| CAP[Existing capture routes]
  QVM --> LIFE[MealCaptureLifecycle]
  LIFE -->|durable accept| QUEUE[PendingAnalysisQueue]
  QUEUE --> DB[(GRDB: meals + pending analyses + items)]
  LIFE -->|schedule processing| RETRY[AnalysisRetryCoordinator]
  RETRY --> QUEUE
  DB -->|one Today ledger snapshot| TVM[TodayViewModel]
  TVM -->|pending + confirmed rows; confirmed totals| TODAY[TodayView]
  DB -->|nonterminal to confirmed events| QVM
  QVM -->|meal-bound completion| UNDO[MainTabView Undo queue]
  UNDO -->|outcome-aware delete| DB
  CAP -->|existing confirmation| DB
```

`MealCaptureLifecycle` remains the feature-facing owner of submission, processing, retry, cancellation, and persistence. Today renders one transaction-consistent ledger projection; the focused quick-log model owns only draft/commands and completion events.

### Bottom chrome and navigation state

```mermaid
stateDiagram-v2
  [*] --> Composer: live Today root at top
  Composer --> FocusedComposer: field focused
  FocusedComposer --> Composer: focus dismissed at top
  FocusedComposer --> NativeTabs: focus dismissed while scrolled
  FocusedComposer --> NativeTabs: select another tab, date, or Today detail
  Composer --> NativeTabs: downward scroll crosses hide threshold
  NativeTabs --> Composer: live Today returns to top
  Composer --> NativeTabs: select another tab, date, or Today detail
  NativeTabs --> NavigationIntent: tap compact Log
  NavigationIntent --> FocusedComposer: root, live day, top, and focus acknowledge
  NavigationIntent --> NavigationIntent: repeated tap replaces generation
```

The resolver gives focus precedence over scroll only while the user remains on the live Today root, so SwiftUI never removes the focused field mid-edit. Explicit tab, date, or detail navigation dismisses focus without clearing the draft before native chrome appears. The navigation intent coordinates owners in a fixed acknowledgement order; chrome is derived only after those owners publish their new state.

### Durable composite states

| Confirmation policy | Request state | Meal state | Durable meaning | Presentation |
|---|---|---|---|---|
| Auto-confirm | Pending or processing | Pending analysis | Accepted and analyzing | Analyzing |
| Auto-confirm | Pending with retry time | Pending analysis | Accepted; automatic retry scheduled | Waiting |
| Auto-confirm | Manual retry | Pending analysis | Accepted; user action required | Retry and Cancel |
| Auto-confirm | Completed | Confirmed | Items and exact totals committed atomically | Confirmed meal row |
| Confirmation-required | Completed | Awaiting confirmation | Existing capture or legacy text result | Existing confirmation flow |
| Any | Row absent | Meal absent | Cancellation or deletion committed | Removed |

The auto-confirm completion transaction may move only from the leased auto-confirm/pending pair to the completed/confirmed pair. It validates the whole result first and rolls back if the meal compare-and-swap, item writes, or request transition cannot all succeed.

### Derived quick-log presentation lifecycle

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Analyzing: durable acceptance commits
  Draft --> Draft: validation or local write fails
  Analyzing --> Waiting: transient failure with retry budget
  Waiting --> Analyzing: retry becomes eligible
  Analyzing --> ManualRetry: retry budget exhausted
  ManualRetry --> Analyzing: user retries
  Analyzing --> Confirmed: atomic completion observed
  Waiting --> Confirmed: atomic completion observed
  ManualRetry --> Confirmed: retry completes
  Analyzing --> Removed: cancellation commits
  Waiting --> Removed: cancellation commits
  ManualRetry --> Removed: cancellation commits
  Confirmed --> Removed: Undo commits
  Confirmed --> Confirmed: Undo expires or deletion fails
```

Undo is presentation state over a confirmed meal, not a queue status. Completed request rows remain durable transition evidence under the queue's existing retention behavior; initial confirmed rows establish observer baseline and do not replay old Undo.

---

## Scope Boundaries

### In scope

- Persistent text composer and compact Log chrome states.
- Scroll, focus, tab, date, and Today-detail transitions required to move between those states.
- Durable quick-log intent, inline pending/failure presentation, atomic auto-confirm, retry, cancellation, edit, and queued Undo.
- Direct routing from the composer tool menu into existing Photo, Scan, Label, and Search flows.
- Removal of the Capture screen's new-description mode and migration of UI coverage to the composer.
- Additive migration that preserves every existing request's confirmation semantics.

### Deferred to Follow-Up Work

- Persisting an unsent composer draft across process termination. The draft survives in-app chrome and route changes; only a sent draft becomes durable in this feature.
- Background execution beyond the existing active-app retry coordinator. Quick logs gain durable recovery, not a new background-processing entitlement.
- Catalogue enrichment as a gate before auto-confirm. Quick logs accept the analyzer result under the same validation rules as existing candidates; optional correction remains available after logging.
- Reworking the entire Today order into a chronological chat transcript or adding assistant prose between every meal.

### Out of scope

- Food imagery, generated assets, image search, or a gallery-style meal ledger.
- Auto-confirm for Photo, Scan, Nutrition Label, catalog Search, recipes, or legacy text requests.
- A custom tab container, fifth Log tab, replacement navigation system, or redesign of Trends, Plan, and Library.
- Voice dictation, water/workout/weight/note logging, saved-meal recommendations, or broader conversational coaching.

---

## System-Wide Impact

- **Platform floor:** The deployment target moves from iOS 26.0 to 26.1 so the shell can dynamically disable the native bottom-accessory host instead of leaving hidden material or a reserved inset behind.
- **Persistent data:** An additive, constrained, non-null confirmation policy defaults to confirmation-required. Migration changes no request status, lease, retry schedule, result payload, fingerprint, meal state, or timestamps.
- **Analysis lifecycle:** Durable acceptance returns before processing. Successful auto-confirm is one transaction whose request completion depends on a matching meal transition; retry delays, leases, idempotency, and stale-worker rules remain shared.
- **Read models:** `MealStore`/`TodayViewModel` expand to one ledger snapshot containing confirmed meals, confirmed-only totals, and unresolved quick-log rows. The quick-log presentation model does not create a competing row source.
- **Navigation:** `MainTabView` owns tab/accessory visibility and one coalescing quick-log navigation intent. Today exposes root, date, scroll-anchor, and focus acknowledgement without taking ownership of global tab state.
- **Deletion and Undo:** Cancel and Undo are outcome-aware database commands. UI queues advance only after success or idempotent already-absent results; failure keeps the same action reachable.
- **Accessibility:** Hidden tabs need an explicit accessibility escape action. Dynamic Type, VoiceOver ordering, focus continuity, and Reduce Motion are acceptance contracts rather than polish.
- **Privacy:** Quick logs reuse one normalized text value already required by image-less analysis. No second display copy or new network payload is introduced.

---

## Risks and Dependencies

- **iOS 26.1 floor:** Dynamic bottom-accessory enablement is unavailable on iOS 26.0. Raising the floor is deliberate and must land with the shell change; otherwise the hidden accessory can retain material or safe-area space.
- **Terminal transaction integrity:** The current queue marks a request completed before attempting the meal transition. U1 must invert that dependency inside one transaction and roll back every write if the meal compare-and-swap or item validation fails.
- **Cancellation versus completion races:** Auto-confirm raises the cost of a weak transition guard. Queue tests must prove a deleted meal cannot be recreated, a stale lease cannot apply after cancellation or retry replacement, and failed deletion does not falsely dismiss the UI action.
- **Ledger handoff:** Independent quick-log and confirmed-day observations can create a gap even when IDs are deduplicated. One transaction-consistent Today ledger snapshot is the mitigation and must exist before row animation.
- **Undo concurrency:** The current shell stores one undoable meal, swallows delete failure, and uses fixed bottom padding. Quick logs require a FIFO, outcome-aware deletion, and chrome-derived placement.
- **Migration safety:** Confirmation policy must be non-null, constrained, and fail closed. Migration must preserve all existing durable queue fields byte-for-byte except the new defaulted column.
- **Navigation reachability:** Compact Log crosses tab, date, detail, scroll, layout, and focus owners. A generation-tagged acknowledgement protocol plus a Show Tabs accessibility action prevents focus races and navigation traps.
- **Working-tree dependency:** This plan builds on the current merged Capture and quantity-first changes already present in the repository. Implementation must reconcile with that working tree rather than restoring the deleted log sheet or the active UI plan's older capture composition.

---

## Implementation Units

### U1. Persist quick-log intent and auto-confirm atomically

- **Goal:** Extend the durable queue so a quick text submission is explicit, upgrade-safe, cancellable, and confirmed in the same guarded transaction that applies its analyzer result.
- **Requirements:** R12-R19
- **Dependencies:** none
- **Files:**
  - `Fond/Database/Migrations.swift`
  - `Fond/Analyzer/PendingAnalysisQueue.swift`
  - `Fond/Features/Capture/MealCaptureLifecycle.swift`
  - `FondTests/Analyzer/PendingAnalysisQueueTests.swift`
  - `FondTests/Database/QuickLogPolicyMigrationTests.swift` — new
  - `FondTests/Features/AnalysisViewModelTests.swift`
  - `Fond.xcodeproj/project.pbxproj` — regenerated membership for the new test file
- **Approach:** Add one non-null, allowed-values confirmation policy to pending analyses with a database default of confirmation-required; quick logs reuse normalized `hints` as their sole canonical display/analyzer text. Introduce a durable-acceptance boundary that commits and returns the meal/request identity before processing, then schedules analysis through the existing coordinator. Preserve the acceptance transaction's `consumedAt` and `localDay` through every retry. Extend successful result application so only an exact auto-confirm policy can validate and confirm: validate every item and aggregate first, require the leased request and pending meal to match, write items, set `confirmedAt` to the transaction's confirmation time, and change exactly one meal before marking exactly one request completed. Any failed precondition rolls back the transaction. Regular, malformed-policy, and unknown-policy requests retain `awaitingConfirmation`.
- **Execution note:** Implement the migration and queue behavior test-first; this unit changes persistent state and the legal terminal transition.
- **Patterns to follow:** Durable state and guarded writes in `Fond/Analyzer/PendingAnalysisQueue.swift`; additive migration defaults and constraints in `Fond/Database/Migrations.swift`; lifecycle scheduling ownership in `Fond/Features/Capture/MealCaptureLifecycle.swift`.
- **Test scenarios:**
  - Migrating existing pending, processing, retry, and completed text rows writes confirmation-required while preserving hints, meal state, request state, leases, retry schedule, payload, fingerprint, and timestamps.
  - The policy column is non-null and constrained; low-level snapshot decoding, recovery selection, and terminal result application treat null, unknown, malformed, or undecodable raw values as confirmation-required and never auto-confirm.
  - Quick-text acceptance writes exactly one meal shell and one pending request with the same meal ID, original `consumedAt`, original local day, canonical description, and auto-confirm policy, then returns before a delayed analyzer completes.
  - Whitespace, over-limit text, or an insert failure writes neither half of the meal/request pair.
  - Repeated submission with the same in-flight intent cannot create duplicate meal or request rows.
  - A valid quick result validates first, writes ordered items and exact calories, preserves the original `consumedAt`, sets `confirmedAt` to the transaction's confirmation time, changes one meal to confirmed, and only then changes one leased request to completed in the same transaction.
  - Failed item validation, a missing/non-pending meal, or a failed meal compare-and-swap rolls back request completion and every item write.
  - The same result applied twice leaves one meal and one item set; a stale lease cannot overwrite a newer retry or cancellation.
  - A regular photo, label, malformed-policy, unknown-policy, or migrated legacy text result still ends in `awaitingConfirmation` and remains recoverable through `AnalysisViewModel`.
  - Cancelling while analysis is leased prevents a late worker from recreating or confirming the meal; deletion failure leaves the durable request and UI action intact.
  - Automatic retry and manual retry retain the same meal ID, canonical description, original `consumedAt`, local day, and auto-confirm policy.
  - A malformed, negative, non-finite, or overflowing result cannot enter the confirmed/completed pair and remains recoverable or cancellable under existing failure policy.
- **Verification:** The database alone proves the feature's core invariant: quick requests move from pending to one confirmed meal without a UI confirmation, while every other request preserves current behavior and every stale/cancelled path remains non-resurrectable.

### U2. Add the quick-log presentation model and completion events

- **Goal:** Give the composer one state owner for draft text, durable commands, and completion events while extending Today with one monotonic ledger snapshot for inline rows and confirmed totals.
- **Requirements:** R7-R8, R14, R16-R22
- **Dependencies:** U1
- **Files:**
  - `Fond/Features/Capture/QuickLogViewModel.swift` — new
  - `Fond/Features/Capture/MealCaptureLifecycle.swift`
  - `Fond/Analyzer/PendingAnalysisQueue.swift`
  - `Fond/Stores/MealStore.swift`
  - `Fond/Features/Today/TodayViewModel.swift`
  - `Fond/Features/Today/DateRail.swift`
  - `FondTests/Features/QuickLogViewModelTests.swift` — new
  - `FondTests/Features/TodayViewModelTests.swift`
  - `Fond.xcodeproj/project.pbxproj` — regenerated membership for new source and test files
- **Approach:** Follow the existing lifecycle factory pattern to construct a shell-lived observable quick-log model. It keeps the unsent draft in memory, coalesces duplicate Send taps, clears only the exact draft whose durable acceptance returned, and routes retry/cancel through `MealCaptureLifecycle`. It observes request/meal transitions only for completion events, establishing an initial baseline and keeping its seen-pending set for the shell lifetime.

  Extend the daily read model to a transaction-consistent Today ledger snapshot containing confirmed meals, confirmed-only totals, and unresolved quick-log rows for the selected date. The UI therefore never merges two independently delivered row snapshots. The date-rail summary records that an earlier day has unresolved quick-log work without counting it as a confirmed entry. Cancel publishes success only after deletion commits; an already-absent meal is idempotent success, while failure retains the row and its action. The quick-log model emits ordered meal-bound completion events for shell consumption but does not own Undo presentation or queue advancement.
- **Execution note:** Implement model and ledger transitions test-first, including observer recreation, simultaneous completion, and deletion-failure cases.
- **Patterns to follow:** GRDB async observation lifecycle and single-snapshot application in `Fond/Features/Today/TodayViewModel.swift`; bounded day summaries in `Fond/Stores/MealStore.swift`; lifecycle view-model factories in `Fond/Features/Capture/MealCaptureLifecycle.swift`; cancellation-safe toast task in `Fond/Design/Components/UndoToast.swift`.
- **Test scenarios:**
  - A valid draft disables duplicate Send, clears immediately after durable acceptance, and leaves later keystrokes intact while analysis continues.
  - A local transaction failure restores Send, preserves the exact draft, and publishes a retryable local error without creating an active row.
  - Two submissions create independent rows ordered by original `consumedAt` descending and stable meal ID descending; equal timestamps and completion in either order cause no identity drift or reorder.
  - One ledger transaction maps pending, automatic-retry, manual-retry, and confirmed states while deriving calories/macros only from confirmed meals.
  - The pending-to-confirmed handoff never emits a missing or duplicate row, never regresses from confirmed to stale pending, and changes totals exactly once.
  - Retry reuses the existing request and row. Cancel removes it only after commit; deletion failure keeps the row and legal action.
  - A pending-to-confirmed transition emits one completion event bound to the meal ID. Unrelated writes, observer recreation, and repeated snapshots do not emit it again.
  - Initial observation of an already-confirmed quick log emits no stale Undo; a request first observed pending and confirmed later in the shell lifetime emits one.
  - Several near-simultaneous confirmations emit distinct meal-bound completion events in deterministic order without duplication; shell FIFO presentation and deletion outcomes are verified in U4.
  - A prior-day unresolved request marks its date rail day, appears when that date is selected, and confirms into that original day's totals.
- **Verification:** Fixture database transitions drive both read models: Today always exposes one monotonic ledger, while the quick-log model's draft, commands, and meal-bound completion events match durable state without requiring a visible capture screen.

### U3. Build the composer and inline quick-log rows

- **Goal:** Make text logging usable from Today with a calm persistent control, clear asynchronous status, direct alternate tools, and no image dependency.
- **Requirements:** R1, R3, R7-R11, R14, R18, R20, R23-R24
- **Dependencies:** U2
- **Files:**
  - `Fond/Features/Capture/QuickLogComposer.swift` — new
  - `Fond/Features/Today/QuickLogEntryRow.swift` — new
  - `Fond/Features/Today/LoggedEntriesList.swift`
  - `Fond/Features/Today/TodayView.swift`
  - `FondUITests/ShellNavigationUITests.swift`
  - `FondUITests/DeterministicJourneyUITests.swift`
  - `Fond.xcodeproj/project.pbxproj` — regenerated membership for new source files
- **Approach:** Compose a full bottom control from a leading native menu, vertical-capable text field, and trailing Send action using existing color, type, radius, spacing, and motion tokens. Do not auto-focus on launch. Keep focus binding outside conditional chrome content so the field remains one logical control through scroll state changes. Render unresolved and confirmed rows from `TodayViewModel`'s single ledger projection using the stable meal ID; analyzing is passive, waiting explains automatic retry, and manual retry exposes Retry and Cancel. The transaction-consistent snapshot changes the row directly from unresolved to confirmed, where the existing editor action applies. Update empty-state copy so it no longer references a generic button below.
- **Patterns to follow:** Native `Menu` usage and accessibility treatment in `Fond/Design/Components/AmountControl.swift`; state copy and retry semantics in `Fond/Features/Capture/CaptureView.swift`; confirmed row and swipe/context actions in `Fond/Features/Today/LoggedEntriesList.swift`; design tokens under `Fond/Design/Tokens/`.
- **Test scenarios:**
  - The live Today root exposes one composer with an empty, unfocused field and disabled Send at launch.
  - Whitespace cannot send; normalized valid text creates one pending row and clears the committed draft.
  - The leading menu exposes exactly Photo, Scan, Label, and Search with distinct accessibility labels.
  - Cancelling any alternate flow returns with the composer draft unchanged and restores the expected chrome/focus state.
  - An analyzing row shows its original description and no calorie value; automatic retry and manual retry states expose only their legal actions.
  - A confirmed quick log replaces the pending row under the same identity, appears once in chronological order, and opens the existing logged-meal editor.
  - An unresolved earlier-day request marks that date in the rail and names its date when selected; confirmation places the ordinary meal on that original date rather than the current one.
  - At accessibility Dynamic Type sizes, the composer expands vertically without clipping Send or the tool menu, and every action remains at least the minimum tap target.
  - VoiceOver announces field purpose, pending/error state, Retry, Cancel, and edit actions in a stable order; decorative state indicators are hidden.
  - Switch Control can traverse and activate the field, tool menu, Send, Retry, Cancel, and confirmed-row edit action; hardware-keyboard Tab and Shift-Tab preserve the same stable order, Return or Command-Return follows the defined Send contract, and Escape never discards the draft.
  - Reduce Motion replaces the pending-to-confirmed movement with a cross-fade or immediate update.
- **Verification:** A deterministic fixture journey can type one meal, observe analyzing and failure variants, resolve it into one ordinary row, and edit it without opening the full-screen analysis confirmation UI.

### U4. Integrate scroll-driven chrome and cut over capture routing

- **Goal:** Connect the composer to the native shell so launch, scroll, compact logging, tabs, dates, details, tool routes, keyboard focus, and Undo behave as one navigation system.
- **Requirements:** R1-R6, R9-R11, R16, R21-R24
- **Dependencies:** U2, U3
- **Files:**
  - `Fond/App/MainTabView.swift`
  - `project.yml`
  - `Fond/App/QuickLogChromeState.swift` — new
  - `Fond/Features/Today/TodayView.swift`
  - `Fond/Features/Capture/CaptureView.swift`
  - `Fond/Design/Components/LogPill.swift`
  - `Fond/Design/Components/UndoToast.swift`
  - `FondTests/App/QuickLogChromeStateTests.swift` — new
  - `FondTests/Features/AnalysisViewModelTests.swift`
  - `FondUITests/ShellNavigationUITests.swift`
  - `FondUITests/DeterministicJourneyUITests.swift`
  - `FondUITests/FondUITests.swift`
  - `Fond.xcodeproj/project.pbxproj` — regenerated membership for new source and test files
- **Approach:** Raise the deployment target to iOS 26.1 and keep `MainTabView` as the single owner of selected tab, presentations, native tab/accessory visibility, capture recovery, and the outcome-aware Undo queue. Add a pure chrome resolver plus a generation-tagged navigation intent. The resolver consumes selected tab, live-date status, Today root/detail status, composer focus, and reduced scroll state. Today reports top/scrolled using native scroll geometry and phase with separate thresholds; the shell disables independent minimization and enables the bottom accessory only when native tabs are visible. The full composer occupies Today's bottom safe area only when both native chrome layers are disabled.

  Compact Log coalesces repeated taps into one acknowledged transition: select Today, select the live date, reset Today to root, wait for its top anchor, scroll to top, then request focus. Today exposes the required root/anchor acknowledgements instead of keeping the detail state private. Re-anchor Undo from resolved chrome geometry rather than fixed padding, and advance its FIFO only after deletion succeeds or reports the meal already absent.

  Expose the remaining Capture destinations as initial routes so the composer menu opens Photo, Scan, Label, or Search directly. Remove Describe from `CaptureInputMode`, its required-description branch, and new-description UI tests. Retain text-aware status and confirmation rendering needed to recover a legacy confirmation-required text request.
- **Patterns to follow:** Single presentation ownership and lifecycle activation in `Fond/App/MainTabView.swift`; `ScrollViewReader` return-to-selection behavior in `Fond/Features/Today/DateRail.swift`; existing capture route acting immediately for Scan in `Fond/Features/Capture/CaptureView.swift`; current shell navigation and Undo journeys in `FondUITests/ShellNavigationUITests.swift`.
- **Test scenarios:**
  - Chrome resolver truth table: live Today/root/top/unfocused produces composer; focus pins the composer only against scroll while still on the live Today root; selecting a non-live date, Today detail, or non-Today tab dismisses focus without clearing the draft and produces native tabs plus compact Log.
  - Hide and show thresholds do not oscillate when scroll geometry hovers around the boundary or changes programmatically.
  - Launch shows the composer without a keyboard; scrolling down shows exactly Today, Trends, Plan, and Library; returning to top restores the composer.
  - A short-content or assistive-technology state can reveal tabs through a scroll interaction or the explicit Show Tabs accessibility action.
  - While typing, a scroll dismisses the keyboard interactively before the field can be removed, and the draft survives the transition.
  - Tapping compact Log from each non-Today tab, a historical/future date, and a Today detail executes the acknowledged root/live-day/top/focus sequence; repeated taps coalesce to the latest generation.
  - Switching tabs and returning preserves each tab's navigation state and the unsent composer draft; accessory enablement leaves no hidden material or safe-area gap in composer state.
  - Photo opens meal photo capture, Scan opens the barcode scanner immediately, Label opens label capture, and Search opens the existing catalog search without an intermediate Describe/Photo choice.
  - A legacy text request recovered after relaunch can still retry, display its analyzed candidate, and require confirmation even though users can no longer start that route from Capture.
  - Quick-log completion shows Undo above both composer and tab chrome; concurrent completions queue; failed deletion retains the correct action and successful Undo refreshes every dependent surface.
  - UI tests assert no `capture-mode-description` control remains and migrate the described-meal journey to the persistent composer.
  - VoiceOver and Switch Control can reveal, traverse, and activate the native tabs when they are visually replaced; hardware-keyboard navigation reaches the same tabs and compact Log without dropping the draft; Reduce Motion avoids a sliding chrome swap.
- **Verification:** On an iPhone simulator and physical iPhone, the complete journey works through the real surface: launch into the composer, quick-log a description, watch it resolve into Today, switch chrome by scrolling, navigate via compact Log, exercise every alternate tool route, and undo the exact auto-logged meal. Existing non-text deterministic journeys continue to confirm before persistence.

---

## Sources and Research

**Repository patterns**

- `Fond/App/MainTabView.swift` — native four-tab shell, bottom accessory, single presentation owner, capture recovery, and current Undo handoff.
- `Fond/Features/Today/TodayView.swift` and `Fond/Features/Today/TodayViewModel.swift` — fixed date rail, scroll content, selected-day semantics, GRDB confirmed-day observation, and Today root/detail state.
- `Fond/Analyzer/PendingAnalysisQueue.swift` — transactional meal/request enqueue, retry leases, guarded completion, idempotent item application, and recoverable-request query.
- `Fond/Features/Capture/MealCaptureLifecycle.swift` and `Fond/Features/Capture/AnalysisViewModel.swift` — lifecycle factories, text submission, catalogue enrichment, confirmation, retry, and legacy recovery.
- `Fond/Stores/MealStore.swift` — confirmed-only daily snapshots and stable confirmed totals.
- `Fond/Design/Components/LogPill.swift` and `Fond/Design/Components/UndoToast.swift` — compact contextual action and current meal-bound Undo value.
- `docs/design/fond-calorie-macro/README.md` — native four-tab identity, live-versus-history date semantics, motion tokens, confirmed-only meal ledger, and accessibility floor.
- `docs/plans/2026-07-24-001-refactor-fond-ui-rework-plan.md` — native-tab decision and the visual baseline this follow-up preserves.
- `.scratch/spec-streamline-capture-lifecycle.md` — one lifecycle owner, durable retry/recovery, shared business logic across live and verification compositions, and the prior confirm-before-persist contract explicitly superseded for quick logs only.

**External guidance and prior art**

- `https://x.com/anshuc/status/2081185524199674196` — interaction reference for keeping natural-language logging beside the daily ledger.
- `https://developer.apple.com/documentation/swiftui/view/tabviewbottomaccessory(content:)` — native tab accessory ownership and placement.
- `https://developer.apple.com/documentation/swiftui/view/tabviewbottomaccessory(isenabled:content:)` — iOS 26.1 dynamic accessory enablement used to remove the accessory host while the composer replaces native chrome.
- `https://developer.apple.com/documentation/swiftui/view/tabbarminimizebehavior(_:)` — iOS 26 automatic versus disabled tab minimization; this plan disables it to avoid competing chrome state.
- `https://developer.apple.com/documentation/swiftui/view/toolbar(_:for:)` — conditional system tab-bar visibility without replacing `TabView`.
- `https://developer.apple.com/documentation/swiftui/view/onscrollgeometrychange(for:of:action:)` and `https://developer.apple.com/documentation/swiftui/view/onscrollphasechange(_:)` — reduced scroll geometry and user/programmatic phase observation.
- `https://developer.apple.com/documentation/swiftui/view/scrolldismisseskeyboard(_:)` — interactive keyboard dismissal in scrollable content.
- `https://developer.apple.com/documentation/swiftui/environmentvalues/accessibilityreducemotion` — motion-sensitive transition behavior.
