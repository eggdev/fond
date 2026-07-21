# Fond Calorie Tracker Design

**Status:** Approved for implementation  
**Date:** 2026-07-21  
**Product:** Fond, a personal iPhone calorie tracker

## 1. Purpose

Fond helps one person lose fat by making calorie tracking fast enough to sustain and transparent enough to trust. It combines confirmed meal estimates with weight, body-composition, activity, workout, and sleep data already available through Apple Health.

The product's primary answer is: **“Given my goal, recent weight trend, normal activity, and activity today, what is a reasonable calorie target today, and why?”**

Sleep and recovery affect coaching about hunger, meal timing, and training expectations. They do not directly change the calorie target.

## 2. Product principles

1. **Local first.** Durable health, meal, goal, and trend data remains on the iPhone in app-owned SQLite storage.
2. **Guidance before dashboards.** The Today screen leads with a plain-language recommendation and exposes its evidence on demand.
3. **AI proposes; the user confirms.** Image analysis returns candidates and confidence. It cannot save a meal or set a target.
4. **Deterministic calorie math.** Versioned application code—not a language model—calculates every target and adjustment.
5. **Honest uncertainty.** Meal estimates use ranges, confidence, and correction prompts instead of false precision.
6. **Trends over noise.** Weekly adjustment uses days the user explicitly marks complete and smoothed weight trends, never one weigh-in.
7. **No punitive recovery logic.** Poor sleep may predict hunger or lower training capacity; it does not reduce that day's calorie allowance.

## 3. First-version scope

### Included

- Native iPhone application for iOS 18 or later, built with SwiftUI.
- Apple Health import for body mass, body-fat percentage, height, basal energy, active energy, workouts, sleep, and the profile values required for a resting-energy fallback.
- Fifty-six-day historical import during onboarding; activity and energy baselines use the most recent 28 valid days.
- Meal-photo analysis for homemade meals.
- Nutrition-label photo extraction.
- Manual correction of foods, portions, calories, and macros.
- Optional weighed-ingredient entry and reusable recipes.
- Recurring-meal templates learned only from confirmed corrections.
- Configurable fat-loss pace from 0.25 to 2.0 lb/week.
- Deterministic daily calorie target with partial activity credit.
- Weekly maintenance-calorie calibration when data quality permits.
- Coach-first Today screen, meal History, and Trends.
- Offline capture and retry.
- Local JSON and CSV export of user-owned data.
- Local destructive reset with explicit confirmation.

### Excluded

- Accounts, cloud backup, and cross-device synchronization.
- iPad, Android, and web clients.
- Direct Oura, Withings, or InBody API integrations.
- Automatic saving of unconfirmed AI estimates.
- Barcode lookup and a general food-catalog search.
- Social features, shared plans, clinician portals, or medical diagnosis.
- Notifications and reminders.
- Recovery-driven calorie reductions.
- Autonomous meal plans or exercise prescriptions.

## 4. System architecture

### 4.1 iPhone application

The app is split into bounded modules with explicit interfaces:

- **Health Import** requests authorization, performs initial and incremental HealthKit reads, reconciles additions and deletions, and produces normalized observations.
- **Meal Capture** owns camera and library input, local image files, meal/label analysis requests, confirmation, corrections, recipes, and retry state.
- **Target Engine** is a pure deterministic module that calculates maintenance estimates, desired deficits, activity credits, safety states, calibration eligibility, and target adjustments.
- **Coach** converts target-engine facts and recovery context into bounded, rule-based guidance. It may use templated copy; it does not ask a language model to decide calories.
- **Persistence** owns the SQLite schema, migrations, transactions, observations, and export.
- **App Shell** owns onboarding, Today, History, Trends, capture presentation, settings, and navigation.

Modules depend on domain interfaces rather than framework implementations. HealthKit, SQLite, camera, and analyzer clients are adapters around those interfaces.

### 4.2 SQLite persistence

Use GRDB with one app-owned SQLite database. Database writes that change a meal and its items, an imported health batch and its sync state, or a target and its audit record must be transactional.

The schema stores:

- app settings, preferred units, and authorization state;
- goal pace and its change history;
- normalized HealthKit observations keyed by HealthKit UUID;
- per-type HealthKit query anchors;
- meals, meal items, estimates, ranges, confidence, and confirmation state;
- recipes and recipe ingredients;
- local image references and pending-analysis state;
- day-completeness declarations;
- computed daily targets with calculation version and input snapshot;
- weekly calibration decisions and human-readable reasons.

Images live in app-private file storage, not as SQLite blobs. SQLite stores their relative paths and lifecycle state. By default, a confirmed meal retains its source image until the meal is deleted; Settings can instead delete source images immediately after confirmation. Removing a meal removes its unreferenced image in the same application operation.

No CloudKit, shared container, or synchronization layer is included.

### 4.3 HealthKit boundary

Apple Health is the only health-data integration in the first version. Oura, Withings, and InBody remain responsible for writing their supported data to Apple Health.

The app requests read-only access to the minimum types needed. Authorization completion does not imply that every read permission was granted, so missing or denied data is represented as unavailable rather than as an error or zero.

Initial import reads the previous 56 days. Baselines use the most recent 28 valid days within that window. Incremental synchronization uses one persisted anchor per HealthKit sample type, handles deleted objects, and records source metadata. Daily aggregates are derived from normalized observations. Overlapping sleep samples and duplicate energy samples from multiple sources must be reconciled by explicit source-selection and overlap rules rather than summed blindly.

The app refreshes on foreground entry and may use HealthKit observer/background delivery as a freshness hint. Correctness cannot depend on immediate background delivery.

### 4.4 Remote meal analyzer

The iPhone calls a narrow HTTPS service for image interpretation. The image-analysis path is stateless; a separate per-installation security component retains only the state required to validate App Attest.

- one current meal or nutrition-label image;
- capture mode (`meal` or `nutrition_label`);
- optional user hints such as known ingredients or plate size;
- a request identifier for idempotency.

It returns a versioned structured response:

- detected items;
- estimated amounts and units;
- calories and available macros per item;
- total calorie range;
- confidence per field;
- clarification prompts, including likely invisible calories;
- model and schema versions.

The service must not receive health history, weight, goals, prior meals, or user identity. It disables request-body logging, response caching, model-training use where the provider supports that control, and image retention. It holds the model credential server-side. Requests use Apple App Attest assertions, reject replayed request identifiers, and are rate-limited.

App Attest requires durable security state. A per-installation security record stores only the anonymous key identifier, validated public key, receipt metadata, monotonic assertion counter, and expiring challenge state. It never stores images, meal content, model outputs, health data, goals, or user identity. The analyzer cannot write to the iPhone database. A successful response remains an estimate until the user confirms it locally.

## 5. User experience

### 5.1 Visual direction

Fond should feel calm, warm, and editorial rather than clinical or gamified. The interface uses restrained color, strong typographic hierarchy, generous spacing, and native interaction patterns. It avoids generic card grids, streak pressure, neon fitness colors, and decorative charts without decisions attached.

Implementation must use dedicated frontend/design review skills, real-device screenshots, and iterative visual comparison. Accessibility, Dynamic Type, VoiceOver labels, contrast, reduce-motion behavior, and comfortable camera/correction tap targets are part of the design quality bar.

### 5.2 Navigation

The primary navigation has three destinations:

- **Today:** coach recommendation, current target, calories logged and remaining, explanation, recovery context, and today's meals.
- **History:** chronological meals and daily summaries with editing and completion state.
- **Trends:** smoothed weight, average intake, estimated deficit, tracking completeness, and target-adjustment history.

A persistent central capture action opens the camera. Settings contains Health access, goal pace, units, export, local image policy, and reset.

### 5.3 Onboarding

Onboarding is resumable and follows this order:

1. Explain local storage and the narrow remote image-analysis boundary.
2. Request only required HealthKit read permissions.
3. Import recent history and report which signals are available.
4. Choose imperial or metric display units.
5. Choose a loss pace from 0.25 to 2.0 lb/week.
6. Show implied daily deficit and percentage of current body weight per week.
7. Explain provisional-target confidence and the data needed for adaptation.
8. Present the first Today recommendation.

A user may continue without HealthKit access and track meals manually. The app must not trap onboarding on missing permissions or missing history.

### 5.4 Today

Today leads with a short coach statement, calorie target, calories remaining, and the primary meal-capture action. “Why this number?” expands a calculation breakdown:

- base maintenance estimate;
- desired deficit;
- activity baseline;
- partial activity credit;
- calibration status and last adjustment;
- provisional or safety state.

Recovery context appears as practical guidance, such as anticipating hunger after short sleep. It never claims causation from a single night and never alters the target directly.

### 5.5 Meal capture and confirmation

Capture has explicit meal and nutrition-label modes.

For a meal photo:

1. Capture or choose an image.
2. Optionally add a hint.
3. Analyze now, save for retry, or enter manually.
4. Review item candidates, portions, calories, macros, confidence, and total range.
5. Answer targeted clarification prompts, especially for oil, dressing, sauce, beverages, and mixed dishes.
6. Correct any item or amount.
7. Confirm and save.
8. Optionally save the confirmed composition as a recipe or recurring meal.

For a nutrition label:

1. Capture the full label.
2. Extract serving size, servings per container, calories, and macros.
3. Show the recognized label fields for correction.
4. Ask how many servings were consumed.
5. Calculate the consumed amount locally and save after confirmation.

The app never silently replaces a user's correction with a later estimate.

### 5.6 Weekly review

The weekly review shows:

- smoothed weight change;
- average confirmed calorie intake;
- average target and estimated deficit;
- complete versus incomplete log days;
- number of weigh-ins;
- whether calibration is eligible;
- any target change and its reason.

The review emphasizes evidence quality. If the app cannot distinguish a true trend from water-weight noise or incomplete tracking, it says so and holds the target steady.

## 6. Target engine

### 6.1 Goal pace and safety state

Loss pace is selectable from 0.25 to 2.0 lb/week in 0.25 lb increments. The nominal daily deficit is:

`weekly pounds × 3,500 / 7`

The interface also shows weekly loss as a percentage of the current smoothed body weight. A requested pace above 1% of body weight per week requires acknowledgment and is marked aggressive.

The resting-energy floor is the median recent HealthKit basal energy, falling back to the Mifflin–St Jeor estimate when basal data is unavailable. If the requested deficit would place the target below that floor, the app does not label the result recommended. It presents the conflict, offers a slower pace, and continues tracking actual intake without medical claims.

### 6.2 Initial maintenance estimate

Preferred source:

`median daily basal energy + median daily active energy`

Use the most recent 28 days with both basal and active energy present. A day is valid when both values cover the app's local calendar day and pass unit and source-reconciliation checks. Keep basal and active components separate for explanation and activity-baseline calculation.

Fallback: use the Mifflin–St Jeor resting-energy equation with current weight, height, age, and biological sex supplied by HealthKit or entered during onboarding. Apply a sedentary provisional activity factor of 1.2. The UI labels this estimate provisional until observed meal and weight data support calibration.

### 6.3 Daily activity credit

The base maintenance estimate already contains normal activity. To avoid double counting:

`excess activity = max(0, today's active energy − rolling 28-day active-energy baseline)`

`activity credit = min(300, 0.50 × excess activity)`

`daily target = base maintenance − desired deficit + activity credit`

The engine does not subtract calories on a below-baseline activity day. All values and caps are stored with the target's calculation version so past recommendations remain explainable after algorithm changes.

### 6.4 Weekly calibration

For each local calendar day, use the median body-mass measurement. Fit a Theil–Sen line to the available daily medians over the latest 14–28 days; its slope multiplied by seven is the weekly weight change. The trend is eligible when measurements span at least 14 days, no gap between measurements exceeds seven days, and the median absolute residual is no more than 1.5% of median body mass.

Calibration is eligible only when the lookback contains:

- at least 14 days explicitly marked complete by the user;
- at least three body-mass measurements spanning at least 14 days;
- no gap between body-mass measurements longer than seven days;
- a weight-trend median absolute residual no greater than 1.5% of median body mass;
- no unresolved unit or import anomalies.

The engine uses average confirmed intake and a robust smoothed weight slope to estimate observed maintenance:

`observed maintenance = average confirmed intake − (weekly weight change in pounds × 3,500 / 7)`

A negative weekly weight change therefore increases estimated maintenance above intake. Incomplete days are excluded rather than treated as zero intake. The estimate is compared with the selected pace and current maintenance estimate.

A weekly adjustment cannot exceed 100 calories in either direction. If the trend is ineligible under the preceding rules or the suggested absolute change is below 50 calories, the engine holds the target steady. Every decision records its inputs, confidence state, and human-readable reason.

### 6.5 Macros

Meal analysis stores calories and available protein, carbohydrate, and fat values. Calories alone drive the first-version adaptive target. Macros are secondary context and do not create macro goals or autonomous dietary prescriptions.

## 7. Failure and recovery behavior

- **HealthKit denied or unavailable:** keep manual meal tracking functional; identify unavailable signals without implying zero values.
- **Partial HealthKit data:** use only valid sources, mark the target provisional, and explain the missing input.
- **No network:** keep the image and draft locally with pending status; support retry and manual completion.
- **Analyzer timeout or invalid response:** preserve the draft, reject malformed fields, and offer retry or manual entry.
- **Low confidence:** require review and make uncertain fields visually prominent.
- **Duplicate analyzer request:** use the request identifier to return or accept one logical result.
- **HealthKit deletion:** delete the normalized observation, recompute affected aggregates, and preserve prior target audit records.
- **Incomplete log day:** exclude it from calibration unless the user explicitly marks the day complete.
- **Database migration failure:** do not open the database with a partially applied schema; retain the original file and present a recoverable error/export path.
- **Image cleanup failure:** keep the database record consistent and retry orphan cleanup later.
- **Export failure:** leave source data untouched and provide a retryable error.

## 8. Privacy and security

- No account or cross-device personal identity. The service recognizes only an anonymous App Attest installation key used for request integrity and rate limiting.
- No cloud database containing health data, meal history, images, model outputs, goals, or analytics telemetry.
- HealthKit data and local meal images remain in the app sandbox.
- Model credentials never ship in the application binary.
- Network transport uses HTTPS and rejects nonconforming response schemas.
- The analyzer endpoint validates App Attest attestation and assertions, binds each assertion to the exact request, atomically advances the per-key counter, rejects expired or replayed challenges and request identifiers, enforces request-size and per-installation rate limits, and stores secrets only in the deployment platform.
- Logs contain request identifiers, timing, status, and coarse error categories only—not images, prompts containing meal details, model output bodies, or health data.
- Export is user-initiated through the system share sheet.
- Reset explains that deletion is local and irreversible, then removes the database and app-owned images.

## 9. Verification strategy

### Target engine

Unit tests cover deficit conversion, percentage-of-weight warnings, resting-floor conflicts, historical-energy baselines, missing data, excess-activity math, the 50% fraction, the 300-calorie cap, no negative activity adjustment, calibration eligibility, incomplete-day exclusion, noisy weight data, and the ±100-calorie weekly limit.

Tests assert observable decisions and explanation inputs, not implementation structure.

### Persistence

Use temporary SQLite databases to test all migrations from each released schema, foreign-key behavior, transactional meal writes, import-and-anchor atomicity, deletion cleanup, target audit preservation, and JSON/CSV export.

### Health import

Use deterministic fixtures through a HealthKit adapter protocol for additions, deletions, units, source overlap, missing permissions, duplicate UUIDs, sleep overlap, and partial days. Verify authorization, historical import, foreground refresh, and incremental updates on a real iPhone.

### Meal analyzer

Contract tests cover meal photos, mixed dishes, nutrition labels, multiple servings, invisible-calorie prompts, low confidence, malformed JSON, unsupported schema versions, timeout, retry, and idempotency. Fixtures contain no personal images or health data.

### User interface

Automated flows cover resumable onboarding, Health denial, provisional targets, capture-to-confirmation, correction persistence, label serving calculation, offline drafts, retry, manual fallback, History edits, day completion, weekly review, export, and reset.

Real-device verification covers camera permissions, photo capture, image orientation, background/foreground transitions, accessibility, Dynamic Type, VoiceOver, reduce motion, dark mode, offline mode, and screenshots at supported device sizes. Visual review compares the implementation against the approved warm editorial direction and iterates until hierarchy and spacing are deliberate.

## 10. Acceptance criteria

The first version is complete when:

1. A fresh install can finish onboarding with or without HealthKit permission.
2. Authorized historical HealthKit data imports into normalized local records without double counting known overlapping sources.
3. The app produces a provisional target and explains every input used.
4. The user can choose any supported loss pace and see deficit, percentage-of-weight, and safety state before saving it.
5. Daily activity credit uses only above-baseline activity, applies 50%, and never exceeds 300 calories.
6. A homemade meal photo can become a corrected, confirmed local meal without exposing health history to the analyzer.
7. A nutrition-label photo can become a corrected serving-based meal entry.
8. No AI result becomes durable nutrition data without confirmation.
9. Capture remains recoverable through network loss, analyzer failure, and app relaunch.
10. Weekly calibration runs only with sufficient complete logs and weigh-ins, changes the base target by at most 100 calories, and records a reason.
11. Poor sleep changes coaching context but not calorie math.
12. All durable data and images remain local except the currently submitted analysis image and hints.
13. The user can export their local data and irreversibly reset it.
14. The key flows pass automated verification and a real-iPhone walkthrough.
15. The final UI matches the approved coach-first, warm editorial direction under visual and accessibility review.

## 11. Technical references

- [Apple HealthKit](https://developer.apple.com/documentation/healthkit)
- [HealthKit authorization](https://developer.apple.com/documentation/healthkit/hkhealthstore/requestauthorization(toshare:read:completion:))
- [HealthKit anchored queries](https://developer.apple.com/documentation/healthkit/hkanchoredobjectquery)
- [HealthKit observer queries](https://developer.apple.com/documentation/healthkit/hkobserverquery)
- [GRDB.swift](https://github.com/groue/GRDB.swift)
