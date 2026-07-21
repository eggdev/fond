# Task 6 Report — Manual Meals, Today, and History

## Result

Implemented the usable local tracker behind completed onboarding:

- Three-tab shell: Today, History, and an intentional Trends empty state.
- Coach-first Today screen with guidance, target, remaining calories, target explanation, live meal list, and manual-only capture.
- Manual add and same-identity edit flow.
- History editing, confirmed deletion, and explicit reversible day-complete controls.
- Repository-first `@MainActor` view models backed by GRDB observations.

## RED / GREEN evidence

### RED

Behavioral tests were added first for the Task 6 contracts. The first focused run failed at compile time because `TodayViewModel`, `HistoryViewModel`, and `MealEditorViewModel` did not exist. The tests specified:

- saving a 650 kcal confirmed manual meal updates Today;
- editing that meal to 700 kcal by the same UUID replaces its items and does not duplicate the total;
- deleting the meal removes both the meal and its item rows;
- History uses stored `localDay` rather than rebucketing `consumedAt`;
- day completeness starts false, is reversible, and alone gates calibration input.

The initial generated test targets also exposed missing generated Info.plists; `project.yml` now explicitly generates them.

### GREEN

Final combined focused run on iPhone 17 Pro simulator:

```text
HistoryViewModelTests: 3 passed
TodayViewModelTests: 2 passed
FondUITests: 2 passed
Total: 7 passed, 0 failed
** TEST SUCCEEDED **
```

Command:

```bash
xcodebuild test -project Fond.xcodeproj -scheme Fond \
  -destination 'platform=iOS Simulator,name=iPhone 17 Pro' \
  -only-testing:FondTests/TodayViewModelTests \
  -only-testing:FondTests/HistoryViewModelTests \
  -only-testing:FondUITests/FondUITests/testManualMealLifecyclePersistsAndCompletionIsReversible \
  -only-testing:FondUITests/FondUITests/testTrackerKeepsCoreActionsReachableAtAccessibilityTextSize
```

After the final toolbar-contrast correction, the complete lifecycle UI test was rerun independently and passed again: 1 passed, 0 failed.

The lifecycle test exercises the real app surface: create 650 → observe Today total → edit the same meal to 700 → observe Today/History without duplication → mark complete → relaunch and confirm persistence → reverse completion → delete → confirm Today is empty.

## Transaction and calibration semantics

- `MealStore.saveConfirmed` validates all items, writes the meal, removes prior child items, and writes the replacement items inside one GRDB writer transaction. The meal UUID is the identity, so a same-ID edit is an atomic replacement rather than an insert beside the old meal.
- `MealStore.deleteMeal` deletes by UUID; foreign-key cascade removes `mealItems` in the same database transaction.
- Today is driven by one `ValueObservation` that reads its meals, confirmed calorie total, target, and completeness from one consistent snapshot.
- History groups by the persisted `localDay`; it never derives a new day from `consumedAt` in the viewer's current time zone.
- Completeness is explicit and defaults to absent/false. Both complete and incomplete choices persist a dedicated day record; reversing completion writes `isComplete = false`. Both directions are user-driven and reversible, and calibration queries include only records whose value is true.
- `completedDaysForCalibration` returns only explicitly complete days. An incomplete day with meals remains visible in History but cannot enter calibration input.

## Visual thesis and critique

The tracker extends onboarding's editorial system rather than adding an app-dashboard aesthetic: warm paper, serif outcome numbers and headlines, moss section labels, terracotta actions, fine rules, generous whitespace, and direct coaching copy. Today leads with the next useful interpretation, not data entry. History reads as a record that the user can stand behind, with completion language explaining the calibration consequence at the control.

Verified screenshots at 1206 × 2622 on iPhone 17 Pro:

- `.superpowers/sdd/task-6-screenshots/today-with-meal.png`
- `.superpowers/sdd/task-6-screenshots/manual-entry.png`
- `.superpowers/sdd/task-6-screenshots/history-complete.png`
- `.superpowers/sdd/task-6-screenshots/manual-entry-filled.png`
- `.superpowers/sdd/task-6-screenshots/trends-empty.png`

Issues found and corrected during inspection:

1. The app initially rendered in a compatibility-sized letterbox. Added generated launch-screen metadata and regenerated the project so the app uses the full device canvas.
2. Manual entry initially auto-opened the keyboard, obscuring hierarchy and the save action. Removed automatic focus; fields retain normal focus, keyboard controls, and accessible labels when selected.
3. Empty fields were visually ambiguous. Added visible localized prompts (`e.g. Dinner`, `0`) using the existing secondary-ink token.
4. Today's bottom capture action clipped against the tab bar. Moved capture into the persistent primary toolbar action, keeping manual entry as its only destination.
5. The target disclosure used a low-contrast system chevron. Replaced it with an explicit terracotta affordance and accessible expanded/collapsed value.
6. History's status/navigation text inherited low-contrast light chrome over the fixed paper palette. Applied explicit light toolbar schemes; the corrected capture has dark, readable chrome.
7. UI verification also runs at accessibility XXXL with Reduce Motion enabled and proves manual capture, Save, Cancel, History, and Trends remain reachable.

## Commit and concerns

Commit message: `feat: track daily meals locally`

No known functional blockers. Trends is intentionally non-interactive until Task 7; capture intentionally opens manual entry only until Task 10.

## Review follow-up

Independent review found three write-failure paths that preserved database state but did not explain the failure to the user. Failure-injection tests were added before the fixes:

```text
RED: 3 executed, 3 failed
- rejected meal insert: missing retry message
- rejected meal delete: missing retry message
- rejected completeness update: missing retry message
```

Meal save now publishes an accessible “nothing was added” retry message. History delete and completion changes use explicit `do`/`catch`, publish action-specific accessible recovery, and keep the previously displayed state when the write fails.

Final focused feature run:

```text
HistoryViewModelTests: 5 passed
TodayViewModelTests: 3 passed
Total: 8 passed, 0 failed
** TEST SUCCEEDED **
```

The full UI class, including every pre-existing onboarding flow, was then run rather than only Task 6 methods:

```text
FondUITests/FondUITests: 8 passed, 0 failed
** TEST SUCCEEDED **
```

The pre-existing onboarding assertion for `today-target` passes after restoring a combined accessibility element with an explicit target label and useful target/logged/remaining value. Fallback guidance is also one combined accessible statement. Both observation tasks cancel during deinitialization.

Final visual review confirms consistent light paper navigation/tab chrome across Today, History, and Trends; a paper action band with an outlined disabled Save state; full-contrast empty-field prompts; a clear enabled Save state; and removal of the duplicate ISO date in History. Disclosure motion is suppressed when Reduce Motion is enabled. The five screenshot files listed above were recaptured from the successful full-class run.

Follow-up commit message: `fix: harden local tracker feedback`
