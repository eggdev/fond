# Task 10 — Camera, Durable Analysis Queue, Confirmation, and Recipes

## Queue invariants

- Image processing finishes before persistence: input magic is validated, UIKit orientation is rendered upright, the longest edge is capped at 1,600 px, and the deterministic JPEG quality ladder must produce a valid JPEG at or below 4 MiB. The final image is written atomically before a database transaction creates anything.
- One database transaction inserts the `.pendingAnalysis` meal draft and one durable `pendingAnalyses` row. The row owns every relaunch/replay field: request ID, meal ID, relative image path, capture mode, hints, timestamps, attempts, next attempt, privacy-safe error code, status, lease, result payload, and response fingerprint.
- Network starts only after that transaction commits. A network or decoding failure leaves both the draft and image in place.
- `requestId` is the queue primary key and `mealId` is unique. The same request ID is sent on every retry. Completed result payloads and fingerprints are persisted, so loading a completed request does not invoke the analyzer again.
- Eligible work is claimed by a conditional database update from `pending`, or from an expired `processing` lease, into `processing` with a unique two-minute lease token. Completion/failure updates require the same request ID, status, and lease token. Concurrent `processEligible` calls therefore have one winner; stale workers cannot commit a result.
- A successful candidate only moves the draft to `.awaitingConfirmation`. Analyzer data is untrusted until local confirmation. Malformed/wrong-version responses keep the draft and image available.
- Corrections are written to the local meal and its ordered items immediately. Re-analysis applies only while the meal is `.pendingAnalysis`; it cannot overwrite `.awaitingConfirmation` corrections or a `.confirmed` meal.
- Images are never deleted on analysis failure. Meal deletion remains the explicit lifecycle boundary and cascades through its pending row.
- If transactional draft/row persistence fails after an atomic image write, the queue removes that new file immediately only after proving no meal or queue row references it. On each active-app reconciliation, files older than the grace window are removed only when neither `meals.imageRelativePath` nor `pendingAnalyses.imageRelativePath` references them.
- Production never substitutes a successful fake when `ANALYZER_BASE_URL` is missing or invalid. The unavailable analyzer records a privacy-safe `configuration_unavailable` failure, preserves the draft/image, moves directly to manual retry, and gives the user a specific manual-entry path.

## Retry table

| Failed analyzer attempt | Durable state | `nextAttemptAt` | User action |
| --- | --- | --- | --- |
| 1 | `pending` | failure time + 1 minute | Automatic when eligible; Retry now is also safe |
| 2 | `pending` | failure time + 5 minutes | Automatic when eligible; Retry now is also safe |
| 3 | `pending` | failure time + 30 minutes | Automatic when eligible; Retry now is also safe |
| 4 and later | `manualRetry` | `NULL` | Manual Retry now only |

`retryNow` clears the last error and any lease, returns `pending`/`manualRetry` work to `pending`, and preserves the same image, draft, and request ID. While the app is active, `AnalysisRetryCoordinator` reconciles orphans, processes eligible work, then sleeps until the exact next durable attempt. New queue work and scene activation wake/restart that schedule; backgrounding cancels it. Automatic retries do not depend on a view redraw or incidental refresh.

## Migration evidence

- The existing sequence was `v1`, then `v2-health-source-device`; Task 10 resolves the stale brief name forward as `v3-recipes-pending-analysis`.
- The migration creates `recipes` and ordered `recipeItems`, with cascading recipe foreign keys, a unique `(recipeId, position)` key, and nonnegative amount/calorie/macro checks.
- It rebuilds `pendingAnalyses` with a cascading unique meal foreign key, validated `meal|nutritionLabel` mode, validated `pending|processing|manualRetry|completed` status, nonnegative attempts, durable lease/result fields, and a check requiring lease token and expiry exactly while processing.
- Existing pending rows are copied forward by joining their meal, preserving attempt timing/error state and deriving the image path/mode. The old table is dropped only after the copy.
- `AppDatabaseTests` asserts three applied migrations and current tables; `RecipeMigrationTests` verifies schema, constraints, cascades, atomic recipe replacement, and migration of the actual `v1` + `v2-health-source-device` predecessor into the durable `v3` shape.

## TDD evidence

### RED

- The first focused build failed because `Recipe`, `RecipeItem`, migration, image-processing, analyzer, and queue symbols did not exist; each boundary test was authored before its implementation.
- Queue tests then exposed actor-await call sites, durable relaunch lookup, stale processing-lease replacement, database-insert image cleanup, and grace-based orphan reconciliation. A real predecessor migration fixture exposed the need to test forward from both existing migrations rather than an invented old-table subset.
- View-model tests initially lacked the untrusted candidate, local serving multiplication, correction ownership, exact post-confirmation totals, finite/bounded serving validation, recipe ordering, durable completed-candidate relaunch, and UIKit submission contracts.
- Retry coordinator RED failed because no active-app scheduler existed; unavailable-analyzer RED failed because production could not construct dependencies without a configured endpoint.

### GREEN

- Final focused core command executed **35 tests with 0 failures** across `RecipeMigrationTests`, `ImageProcessorTests`, `AnalyzerClientTests`, `PendingAnalysisQueueTests`, `AnalysisViewModelTests`, and `AnalysisRetryCoordinatorTests` on the iPhone 17 Pro simulator.
- Queue coverage includes write-before-network, failed-image retention, immediate unreferenced cleanup after DB failure, grace-based orphan reconciliation, 1/5/30-minute scheduling then manual-only, exact next-attempt scheduling while active, durable pending and completed-candidate relaunch lookup, stale processing-lease replacement, malformed-response retention, idempotent completed result loading, and concurrent claim single-winner behavior.
- Analyzer coverage proves authenticated transport, `/v1/analyze`, strict schema-version/mode decoding, rejection of unknown fields and malformed nested values/ranges, privacy-safe error mapping without response-body leakage, and fail-closed unavailable configuration.
- Image coverage proves orientation normalization, 1,600-pixel cap, valid JPEG magic, 4 MiB cap, atomic final write, unsupported magic rejection, and deterministic size failure.

## UI and screenshots

The deterministic analyzer/image seam is dependency-injected for UI tests; production continues to use `UIImagePickerController` camera capture, `PhotosPicker`, `ImageProcessor`, the authenticated analyzer, and the durable queue.

Task 10 UI tests passed:

- Meal candidate → low-confidence/range/prompts → calorie correction → confirm → exact reviewed total → save recipe → reuse recipe: **PASS**.
- Nutrition-label extraction → reject over-100 servings → 2.5 consumed servings → local 160-to-400 kcal and macro multiplication → confirm: **PASS**.
- Offline failure → durable app termination/relaunch → Retry now → candidate: **PASS**.
- Completed unconfirmed candidate → app termination/relaunch → confirmation restored without another analysis: **PASS**.
- Missing analyzer configuration → preserved local photo/draft → explicit Enter manually path → manual editor: **PASS**.
- Onboarding-without-Health regression: **PASS**.
- Manual meal save/edit/completion/relaunch regression: **PASS** after replacing an obsolete exact Trends empty-reason assertion with the stable Trends header contract.

Captured evidence in `.superpowers/sdd/task-10-screenshots/`:

1. `01-meal-framing.png`
2. `02-meal-candidate.png`
3. `03-meal-correction.png`
4. `04-meal-confirmed.png`
5. `05-recipe-saved.png`
6. `06-recipe-used.png`
7. `07-label-framing.png`
8. `08-label-candidate.png`
9. `09-label-servings.png`
10. `10-label-confirmed.png`
11. `11-offline-safe.png`
12. `12-offline-relaunch.png`
13. `13-manual-retry.png`
14. `14-completed-candidate-relaunch.png`

### Visual inspection and fixes

- Initial framing hierarchy was clear, but the system segmented control inherited dark appearance and made the selected mode ambiguous. The capture presentation now pins light appearance; the final selected segment is white with dark text and the unselected mode remains legible.
- Initial candidate/confirmed/label/offline captures had a critical black background with dark editorial ink. The standalone scaffold had no paper background. Adding full-screen paper behind the scroll region restores intended contrast across review, label, and offline/retry states.
- Confirmed screens initially showed a small isolated paper rectangle where an empty action inherited inset padding. The action area now frames to full width, producing a coherent full-width band/safe area.
- Editable values initially rendered white on paper because the full-screen presentation inherited dark text-field appearance. Candidate item, serving, and recipe fields now explicitly use ink, and the presentation uses light appearance. The final captures show legible values and confidence labels.
- The recipe-reuse capture shows both 680-kcal meals above the translucent tab bar with bottom safe-area padding; the list remains scrollable and no action is obstructed.
- The confirmed-meal capture is explicitly returned to the top before capture, proving the exact reviewed 680-kcal total and correction-ownership copy rather than leaving the total outside the viewport.
- VoiceOver identifiers cover capture source, framing, editable fields, confidence/range/prompts, local totals, retry, recipe save/use, and confirmation. Layout uses semantic Dynamic Type fonts and no required motion; no new animation was introduced.

## Verification

- Focused core tests: **PASS**, 35/35.
- Task 10 UI flows: **PASS**, 5/5 (meal/correction/confirmation/recipe, label serving math and invalid-boundary feedback, offline relaunch/manual retry, completed-candidate relaunch, unavailable-analyzer manual fallback).
- Onboarding and manual lifecycle regressions: **PASS**, 2/2.
- `xcodebuild build -project Fond.xcodeproj -scheme Fond -destination 'generic/platform=iOS Simulator'`: **PASS** after final coordinator, cleanup, validation, and visual fixes.
- No deployment, push, secret mutation, or production access was performed.

## Device gap

No connected physical iPhone was available. Camera hardware capture, real Photos library selection, true airplane mode, kill/relaunch on device, and orientation behavior on a captured HEIC/JPEG therefore remain unverified on hardware. Simulator tests exercise deterministic upright/right-oriented inputs, durable termination/relaunch, offline failures, manual retry, and both capture modes. Physical-device verification is still required before release.

## Commit

Task 10 implementation and this report are committed with message `feat: confirm meals from photos`.

## Concerns

- The simulator cannot prove `UIImagePickerController` camera availability, privacy-prompt behavior, or real metadata/orientation combinations from a physical camera.
- Automatic retries run on an exact durable schedule while Fond is active. The coordinator cancels on backgrounding and resumes/reconciles on activation; no background execution entitlement was added, so iOS does not guarantee execution while the app is suspended.
- The analyzer endpoint remains intentionally fail-closed when `ANALYZER_BASE_URL` is absent or invalid: the image/draft remain local and the UI offers manual entry. No endpoint or credential was provisioned in this task.
