# Fond Calorie Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a polished, local-first iPhone calorie tracker that imports Apple Health data, estimates and confirms meals from photos, and adapts a transparent daily calorie target from activity, intake, and weight trends.

**Architecture:** A native SwiftUI iOS 18 app stores all personal data in app-owned SQLite through GRDB. Pure Swift domain services own target and coaching decisions; HealthKit, camera, filesystem, and network code sit behind protocols. A Cloudflare Worker sends only the current image to OpenAI and uses one Durable Object per anonymous App Attest key for challenges, public keys, and assertion counters; it stores no health or meal data.

**Tech Stack:** Swift 6.3, SwiftUI, Observation, HealthKit, DeviceCheck/App Attest, CryptoKit, GRDB.swift 7.11.1, XcodeGen 2.46.0, XCTest/XCUITest, TypeScript 7, Cloudflare Workers/Wrangler 4.112, Durable Objects, Vitest 4.1, node-app-attest 1.0.1, OpenAI Responses API with `gpt-4.1-mini`, AJV 8.20.

## Global Constraints

- Target iOS 18 or later; bundle identifier is `com.blockmengroup.fond`.
- Durable health, meal, goal, target, trend, and image data remains in the iPhone app sandbox.
- No account, CloudKit, cloud backup, cross-device sync, direct vendor APIs, barcode database, notifications, or social features.
- The analyzer receives only one current image, capture mode, request ID, and optional meal hints; it never receives health history, weight, goals, prior meals, or identity.
- Every AI result is an untrusted candidate until the user confirms it; the model never calculates daily targets.
- Target math is deterministic and versioned: 50% credit only for active energy above the 28-day baseline, capped at 300 kcal, with no negative same-day activity adjustment.
- Goal pace is 0.25–2.0 lb/week; above 1% body weight/week is marked aggressive; below-resting-energy results are not presented as recommended.
- Calibration requires 14 explicitly complete days and at least three weights spanning 14 days, with no gap over seven days and trend residual no greater than 1.5% of median weight; adjustments are capped at ±100 kcal/week and changes below 50 kcal are held.
- Poor sleep changes coaching context only, never calorie math.
- Use the warm, calm, editorial coach-first direction approved in the design. UI tasks must load `ce-frontend-design` and `frontend-design`, verify on a real simulator/device, and iterate from screenshots rather than stopping at compilation.
- Swift code compiles under strict concurrency. Domain values use `Double` for calorie/weight calculations and normalize database values to canonical units: kcal, kilograms, seconds, and UTC timestamps plus an explicit local-day key.
- Every persisted target and analysis stores a schema/calculation version so old records remain explainable.

---

## File Structure

```text
.gitignore                              Generated, local, and secret files
project.yml                             XcodeGen source of truth
Config/Debug.xcconfig                   Local Worker URL and development App Attest mode
Config/Release.xcconfig                 Release defaults; imports untracked Release.local.xcconfig
Fond/App/FondApp.swift                  Composition root
Fond/App/AppDependencies.swift          Live, preview, and UI-test dependency graphs
Fond/App/AppRouter.swift                Onboarding/root navigation state
Fond/App/RootView.swift                 Onboarding versus main-shell switch
Fond/Design/FondTheme.swift             Color, typography, spacing, motion tokens
Fond/Design/Components/*.swift          Reusable editorial UI primitives
Fond/Domain/GoalSettings.swift          Goal pace, units, profile fallback
Fond/Domain/HealthObservation.swift     Canonical HealthKit-derived values
Fond/Domain/Meal.swift                  Meals, items, confidence, ranges, drafts
Fond/Domain/Target.swift                Target inputs/results, trend, calibration decisions
Fond/Database/AppDatabase.swift         GRDB connection and transaction boundary
Fond/Database/Migrations.swift          Ordered SQLite schema migrations
Fond/Stores/SettingsStore.swift         Settings and onboarding persistence
Fond/Stores/MealStore.swift             Meal/draft/recipe transactions and observations
Fond/Stores/HealthStore.swift           Imported observations and sync anchors
Fond/Stores/TargetStore.swift           Daily target and calibration audit persistence
Fond/Health/HealthDataClient.swift      HealthKit-neutral protocol
Fond/Health/HealthKitClient.swift       Authorization, profile, anchored-query adapter
Fond/Health/HealthSyncService.swift     Atomic import, deletion, aggregation, reconciliation
Fond/Targeting/TargetEngine.swift       Pure daily target math
Fond/Targeting/WeightTrend.swift        Theil–Sen trend and eligibility
Fond/Targeting/CalibrationEngine.swift  Weekly observed-maintenance adjustment
Fond/Coaching/CoachEngine.swift         Rule-based recovery/intake guidance
Fond/Analyzer/AnalyzerClient.swift      Versioned app/server contract
Fond/Analyzer/AppAttestClient.swift     Challenge, attestation, assertion signing
Fond/Analyzer/PendingAnalysisQueue.swift Durable offline/retry orchestration
Fond/Capture/CameraPicker.swift         Native camera bridge
Fond/Capture/ImageProcessor.swift       Orientation-safe resize/compression
Fond/Features/Onboarding/*.swift        Privacy, Health, units, profile, goal, import flow
Fond/Features/Today/*.swift             Coach-first daily recommendation and meals
Fond/Features/Capture/*.swift           Camera, analysis, confirmation, manual editor
Fond/Features/History/*.swift           Day list, meal editing, completeness
Fond/Features/Trends/*.swift            Weekly evidence and target adjustments
Fond/Features/Settings/*.swift          Permissions, goal, image policy, export, reset
Fond/Export/DataExporter.swift          Local JSON/CSV export
Fond/Reset/ResetService.swift           Transactional local deletion
FondTests/**/*.swift                    Pure, database, adapter, and view-model tests
FondUITests/**/*.swift                  User-flow tests
MealAnalyzer/package.json               Worker scripts and pinned dependencies
MealAnalyzer/wrangler.jsonc             Worker, Durable Object, and observability config
MealAnalyzer/src/contracts.ts           Request/response schema and AJV validator
MealAnalyzer/src/model.ts               OpenAI Responses client
MealAnalyzer/src/appAttest.ts           node-app-attest wrapper
MealAnalyzer/src/InstallationSecurity.ts Per-installation Durable Object
MealAnalyzer/src/index.ts               HTTP router and privacy-safe errors/logging
MealAnalyzer/test/**/*.test.ts          Worker contract/security/model tests
```

---

### Task 1: Reproducible iOS Project and Test Harness

**Files:**
- Create: `.gitignore`
- Create: `project.yml`
- Create: `Config/Debug.xcconfig`
- Create: `Config/Release.xcconfig`
- Create: `Fond/App/FondApp.swift`
- Create: `Fond/App/AppMetadata.swift`
- Create: `Fond/App/RootView.swift`
- Create: `Fond/Resources/Assets.xcassets/Contents.json`
- Create: `FondTests/SmokeTests.swift`
- Create: `FondUITests/FondUITests.swift`

**Interfaces:**
- Produces: Xcode scheme `Fond`; bundle identifier `com.blockmengroup.fond`; test targets `FondTests` and `FondUITests`; `AppMetadata.displayName`.
- Consumes: none.

- [ ] **Step 1: Install and pin the project generator**

Run:

```bash
brew install xcodegen
xcodegen --version
```

Expected: `Version: 2.46.0`.

- [ ] **Step 2: Write the failing smoke tests**

```swift
// FondTests/SmokeTests.swift
import XCTest
@testable import Fond

final class SmokeTests: XCTestCase {
    func testProductIdentity() {
        XCTAssertEqual(AppMetadata.displayName, "Fond")
        XCTAssertEqual(AppMetadata.bundleIdentifier, "com.blockmengroup.fond")
    }
}
```

```swift
// FondUITests/FondUITests.swift
import XCTest

final class FondUITests: XCTestCase {
    func testAppLaunches() {
        let app = XCUIApplication()
        app.launchArguments = ["-ui-testing"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Fond"].waitForExistence(timeout: 3))
    }
}
```

- [ ] **Step 3: Create the project specification and minimal app**

```gitignore
# Generated Xcode project and local build state
Fond.xcodeproj/
DerivedData/
*.xcuserstate

# Local configuration, secrets, and Worker state
Config/Debug.local.xcconfig
Config/Release.local.xcconfig
MealAnalyzer/.dev.vars
MealAnalyzer/.wrangler/
MealAnalyzer/node_modules/

# Design-session and verification artifacts
.superpowers/
.artifacts/
```

```yaml
# project.yml
name: Fond
options:
  minimumXcodeGenVersion: 2.46.0
  deploymentTarget:
    iOS: "18.0"
  generateEmptyDirectories: true
configs:
  Debug: debug
  Release: release
packages:
  GRDB:
    url: https://github.com/groue/GRDB.swift
    exactVersion: 7.11.1
settings:
  base:
    SWIFT_VERSION: 6.0
    SWIFT_STRICT_CONCURRENCY: complete
    GENERATE_INFOPLIST_FILE: NO
    CURRENT_PROJECT_VERSION: 1
    MARKETING_VERSION: 0.1.0
    CODE_SIGN_STYLE: Automatic
configFiles:
  Debug: Config/Debug.xcconfig
  Release: Config/Release.xcconfig
targets:
  Fond:
    type: application
    platform: iOS
    sources:
      - Fond
    dependencies:
      - package: GRDB
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: com.blockmengroup.fond
        INFOPLIST_FILE: Fond/Resources/Info.plist
        CODE_SIGN_ENTITLEMENTS: Fond/Resources/Fond.entitlements
    info:
      path: Fond/Resources/Info.plist
      properties:
        CFBundleDisplayName: Fond
        UIApplicationSceneManifest:
          UIApplicationSupportsMultipleScenes: false
        NSCameraUsageDescription: Fond uses the camera to estimate meals and read nutrition labels.
        NSPhotoLibraryUsageDescription: Fond uses selected photos to estimate meals and read nutrition labels.
        NSHealthShareUsageDescription: Fond reads energy, activity, sleep, weight, and body composition to explain and adapt your calorie target.
        ANALYZER_BASE_URL: $(ANALYZER_BASE_URL)
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true
    entitlements:
      path: Fond/Resources/Fond.entitlements
      properties:
        com.apple.developer.healthkit: true
        com.apple.developer.devicecheck.appattest-environment: $(APP_ATTEST_ENVIRONMENT)
    scheme:
      testTargets: [FondTests, FondUITests]
      gatherCoverageData: true
  FondTests:
    type: bundle.unit-test
    platform: iOS
    sources: [FondTests]
    dependencies:
      - target: Fond
  FondUITests:
    type: bundle.ui-testing
    platform: iOS
    sources: [FondUITests]
    dependencies:
      - target: Fond
```

```xcconfig
// Config/Debug.xcconfig
ANALYZER_BASE_URL = http:/$()/127.0.0.1:8787
APP_ATTEST_ENVIRONMENT = development
#include? "Debug.local.xcconfig"
```

```xcconfig
// Config/Release.xcconfig
APP_ATTEST_ENVIRONMENT = production
#include? "Release.local.xcconfig"
```

The split `http:/$()/` prevents `//` from being parsed as an xcconfig comment and resolves to `http://`.


```json
// Fond/Resources/Assets.xcassets/Contents.json
{
  "info": {
    "author": "xcode",
    "version": 1
  }
}
```
```swift
// Fond/App/AppMetadata.swift
enum AppMetadata {
    static let displayName = "Fond"
    static let bundleIdentifier = "com.blockmengroup.fond"
}
```

```swift
// Fond/App/FondApp.swift
import SwiftUI

@main
struct FondApp: App {
    var body: some Scene {
        WindowGroup { RootView() }
    }
}
```

```swift
// Fond/App/RootView.swift
import SwiftUI

struct RootView: View {
    var body: some View {
        Text("Fond")
            .font(.largeTitle.weight(.semibold))
            .accessibilityAddTraits(.isHeader)
    }
}
```

- [ ] **Step 4: Generate and run the tests**

Run:

```bash
xcodegen generate
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' CODE_SIGNING_ALLOWED=NO
```

Expected: `** TEST SUCCEEDED **` with one unit and one UI test passing.

- [ ] **Step 5: Commit the scaffold**

```bash
git add .gitignore project.yml Config Fond FondTests FondUITests
git commit -m "chore: scaffold native Fond app"
```

---

### Task 2: Local SQLite Domain and Transaction Boundaries

**Files:**
- Create: `Fond/Domain/GoalSettings.swift`
- Create: `Fond/Domain/Meal.swift`
- Create: `Fond/Database/AppDatabase.swift`
- Create: `Fond/Database/Migrations.swift`
- Create: `Fond/Stores/MealStore.swift`
- Create: `Fond/Stores/SettingsStore.swift`
- Create: `FondTests/Database/AppDatabaseTests.swift`
- Create: `FondTests/Stores/MealStoreTests.swift`

**Interfaces:**
- Produces: `AppDatabase.live()`, `AppDatabase.inMemory()`, `MealStore.saveConfirmed(_:)`, `MealStore.saveDraft(_:)`, and `SettingsStore`.
- Consumes: GRDB package from Task 1.

- [ ] **Step 1: Define domain values and failing transaction tests**

```swift
// Fond/Domain/Meal.swift
import Foundation

enum MealCaptureMode: String, Codable, Sendable { case meal, nutritionLabel, manual }
enum EstimateConfidence: String, Codable, Sendable { case low, medium, high }
enum MealState: String, Codable, Sendable { case draft, pendingAnalysis, awaitingConfirmation, confirmed }

struct CalorieRange: Codable, Equatable, Sendable {
    let lower: Double
    let upper: Double

    init(lower: Double, upper: Double) {
        precondition(lower >= 0 && upper >= lower)
        self.lower = lower
        self.upper = upper
    }
}

struct MealItem: Identifiable, Codable, Equatable, Sendable {
    let id: UUID
    var name: String
    var amount: Double
    var unit: String
    var calories: Double
    var proteinGrams: Double?
    var carbohydrateGrams: Double?
    var fatGrams: Double?
    var confidence: EstimateConfidence
}

struct Meal: Identifiable, Codable, Equatable, Sendable {
    let id: UUID
    var consumedAt: Date
    var localDay: String
    var mode: MealCaptureMode
    var state: MealState
    var items: [MealItem]
    var calorieRange: CalorieRange?
    var imageRelativePath: String?
    var analysisSchemaVersion: Int?
    var confirmedAt: Date?

    var confirmedCalories: Double { items.reduce(0) { $0 + $1.calories } }
}
```

```swift
// Fond/Domain/GoalSettings.swift
import Foundation

enum DisplayUnits: String, Codable, Sendable { case imperial, metric }

struct HealthProfile: Codable, Equatable, Sendable {
    var birthDate: Date
    var biologicalSex: BiologicalSex
    var heightMeters: Double
    var weightKilograms: Double
}

enum BiologicalSex: String, Codable, Sendable { case female, male, notSet }

struct GoalSettings: Codable, Equatable, Sendable {
    var displayUnits: DisplayUnits
    var lossRatePoundsPerWeek: Double
    var fallbackProfile: HealthProfile?
    var hasAcknowledgedAggressiveRate: Bool
}
```

```swift
// FondTests/Stores/MealStoreTests.swift
import GRDB
import XCTest
@testable import Fond

private extension Meal {
    static func fixture(state: MealState, itemCalories: [Double]) -> Meal {
        let mealID = UUID()
        return Meal(
            id: mealID,
            consumedAt: Date(timeIntervalSince1970: 1_700_000_000),
            localDay: "2026-07-21",
            mode: .manual,
            state: state,
            items: itemCalories.enumerated().map { index, calories in
                MealItem(
                    id: UUID(),
                    name: "Item \(index + 1)",
                    amount: 1,
                    unit: "serving",
                    calories: calories,
                    proteinGrams: nil,
                    carbohydrateGrams: nil,
                    fatGrams: nil,
                    confidence: .high
                )
            },
            calorieRange: nil,
            imageRelativePath: nil,
            analysisSchemaVersion: nil,
            confirmedAt: state == .confirmed ? Date(timeIntervalSince1970: 1_700_000_100) : nil
        )
    }
}

final class MealStoreTests: XCTestCase {
    func testConfirmedMealAndItemsCommitAtomically() throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let meal = Meal.fixture(state: .confirmed, itemCalories: [340, 310])

        try store.saveConfirmed(meal)

        XCTAssertEqual(try store.fetchMeal(id: meal.id), meal)
        XCTAssertEqual(try store.totalConfirmedCalories(on: meal.localDay), 650)
    }

    func testInvalidItemRollsBackMeal() throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let invalid = Meal.fixture(state: .confirmed, itemCalories: [-1])

        XCTAssertThrowsError(try store.saveConfirmed(invalid))
        XCTAssertNil(try store.fetchMeal(id: invalid.id))
    }
}
```

- [ ] **Step 2: Run the store test and verify red**

Run:

```bash
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -only-testing:FondTests/MealStoreTests CODE_SIGNING_ALLOWED=NO
```

Expected: compile failure for missing `AppDatabase` and `MealStore`.

- [ ] **Step 3: Implement the database, migration, and records**

```swift
// Fond/Database/AppDatabase.swift
import Foundation
import GRDB

struct AppDatabase: Sendable {
    let writer: any DatabaseWriter

    static func live() throws -> Self {
        let support = try FileManager.default.url(
            for: .applicationSupportDirectory,
            in: .userDomainMask,
            appropriateFor: nil,
            create: true
        )
        let directory = support.appending(path: "Fond", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        var configuration = Configuration()
        configuration.foreignKeysEnabled = true
        configuration.prepareDatabase { db in try db.execute(sql: "PRAGMA journal_mode = WAL") }
        let pool = try DatabasePool(path: directory.appending(path: "fond.sqlite").path, configuration: configuration)
        try Migrations.migrator.migrate(pool)
        return Self(writer: pool)
    }

    static func inMemory() throws -> Self {
        let queue = try DatabaseQueue()
        try Migrations.migrator.migrate(queue)
        return Self(writer: queue)
    }
}
```

```swift
// Fond/Database/Migrations.swift
import GRDB

enum Migrations {
    static var migrator: DatabaseMigrator {
        var migrator = DatabaseMigrator()
        migrator.registerMigration("v1") { db in
            try db.create(table: "settings") { t in
                t.primaryKey("key", .text)
                t.column("value", .blob).notNull()
            }
            try db.create(table: "meals") { t in
                t.primaryKey("id", .text)
                t.column("consumedAt", .datetime).notNull()
                t.column("localDay", .text).notNull().indexed()
                t.column("mode", .text).notNull()
                t.column("state", .text).notNull()
                t.column("rangeLower", .double)
                t.column("rangeUpper", .double)
                t.column("imageRelativePath", .text)
                t.column("analysisSchemaVersion", .integer)
                t.column("confirmedAt", .datetime)
            }
            try db.create(table: "mealItems") { t in
                t.primaryKey("id", .text)
                t.column("mealId", .text).notNull().indexed().references("meals", onDelete: .cascade)
                t.column("position", .integer).notNull()
                t.column("name", .text).notNull()
                t.column("amount", .double).notNull().check { $0 >= 0 }
                t.column("unit", .text).notNull()
                t.column("calories", .double).notNull().check { $0 >= 0 }
                t.column("proteinGrams", .double)
                t.column("carbohydrateGrams", .double)
                t.column("fatGrams", .double)
                t.column("confidence", .text).notNull()
            }
            try db.create(table: "healthObservations") { t in
                t.primaryKey("id", .text)
                t.column("metric", .text).notNull().indexed()
                t.column("startAt", .datetime).notNull()
                t.column("endAt", .datetime).notNull()
                t.column("value", .double).notNull()
                t.column("unit", .text).notNull()
                t.column("sourceBundle", .text).notNull()
                t.column("localDay", .text).notNull().indexed()
            }
            try db.create(table: "healthSyncAnchors") { t in
                t.primaryKey("metric", .text)
                t.column("archive", .blob).notNull()
            }
            try db.create(table: "dayCompleteness") { t in
                t.primaryKey("localDay", .text)
                t.column("isComplete", .boolean).notNull()
                t.column("markedAt", .datetime).notNull()
            }
            try db.create(table: "dailyTargets") { t in
                t.primaryKey("localDay", .text)
                t.column("payload", .blob).notNull()
                t.column("calculationVersion", .integer).notNull()
            }
            try db.create(table: "calibrationDecisions") { t in
                t.primaryKey("id", .text)
                t.column("decidedAt", .datetime).notNull()
                t.column("payload", .blob).notNull()
                t.column("calculationVersion", .integer).notNull()
            }
            try db.create(table: "pendingAnalyses") { t in
                t.primaryKey("requestId", .text)
                t.column("mealId", .text).notNull().unique().references("meals", onDelete: .cascade)
                t.column("attemptCount", .integer).notNull().defaults(to: 0)
                t.column("nextAttemptAt", .datetime)
                t.column("lastErrorCode", .text)
            }
        }
        return migrator
    }
}
```

Implement `MealStore.saveConfirmed(_:)` as one `writer.write` transaction that validates every amount and calorie before upserting the meal and replacing its ordered items. Add record structs private to the store; do not make GRDB records domain types.

```swift
struct SettingsStore: Sendable {
    let database: AppDatabase

    func value<Value: Codable & Sendable>(for key: String, as type: Value.Type) throws -> Value?
    func set<Value: Codable & Sendable>(_ value: Value, for key: String) throws
    func removeValue(for key: String) throws
}
```

- [ ] **Step 4: Add migration and repository tests, then run the database suite**

Add assertions for foreign-key cascades, schema idempotence, meal transaction rollback, and a temporary-file migration opened twice. Health import and target audit tests arrive with their stores in Tasks 3–4.

Run:

```bash
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -only-testing:FondTests/Database -only-testing:FondTests/Stores CODE_SIGNING_ALLOWED=NO
```

Expected: all database and store tests pass.

- [ ] **Step 5: Commit local persistence**

```bash
git add Fond/Domain Fond/Database Fond/Stores FondTests/Database FondTests/Stores
git commit -m "feat: add local nutrition database"
```

---

### Task 3: Deterministic Target, Trend, and Calibration Engines

**Files:**
- Create: `Fond/Domain/Target.swift`
- Create: `Fond/Stores/TargetStore.swift`
- Create: `Fond/Targeting/TargetEngine.swift`
- Create: `Fond/Targeting/WeightTrend.swift`
- Create: `Fond/Targeting/CalibrationEngine.swift`
- Create: `Fond/Targeting/RestingEnergyEstimator.swift`
- Create: `FondTests/Targeting/TargetEngineTests.swift`
- Create: `FondTests/Targeting/WeightTrendTests.swift`
- Create: `FondTests/Targeting/CalibrationEngineTests.swift`

**Interfaces:**
- Produces: `TargetEngine.calculate(_:) -> DailyTarget`, `WeightTrend.fit(_:) -> WeightTrendResult`, `CalibrationEngine.decide(_:) -> CalibrationDecision`.
- Consumes: database transaction boundary from Task 2.

- [ ] **Step 1: Define exact inputs and failing boundary tests**

```swift
// Fond/Domain/Target.swift
import Foundation

struct TargetInput: Equatable, Sendable {
    let localDay: String
    let maintenanceKcal: Double
    let restingFloorKcal: Double
    let selectedLossPoundsPerWeek: Double
    let smoothedWeightPounds: Double
    let activeEnergyTodayKcal: Double
    let activeEnergyBaselineKcal: Double
}

enum TargetSafety: String, Codable, Sendable { case recommended, aggressive, belowRestingFloor }

struct DailyTarget: Codable, Equatable, Sendable {
    let localDay: String
    let maintenanceKcal: Double
    let desiredDeficitKcal: Double
    let activityCreditKcal: Double
    let targetKcal: Double
    let weeklyBodyWeightPercent: Double
    let safety: TargetSafety
    let calculationVersion: Int
}

struct WeightPoint: Equatable, Sendable { let dayIndex: Int; let pounds: Double }
struct WeightTrendResult: Equatable, Sendable {
    let weeklyChangePounds: Double
    let medianWeightPounds: Double
    let medianAbsoluteResidualPounds: Double
    let eligible: Bool
}

enum CalibrationReason: String, Codable, Sendable {
    case adjusted, insufficientCompleteDays, insufficientWeights, ineligibleTrend, anomaly, belowThreshold
}

struct CalibrationInput: Equatable, Sendable {
    let averageConfirmedIntakeKcal: Double
    let completeDayCount: Int
    let currentMaintenanceKcal: Double
    let trend: WeightTrendResult
    let hasImportAnomaly: Bool
}

struct CalibrationDecision: Identifiable, Codable, Equatable, Sendable {
    let id: UUID
    let decidedAt: Date
    let reason: CalibrationReason
    let observedMaintenanceKcal: Double?
    let appliedChangeKcal: Double
    let calculationVersion: Int
}
```

```swift
private extension TargetInput {
    static func fixture(
        activeToday: Double = 400,
        activeBaseline: Double = 400,
        lossRate: Double = 1,
        weight: Double = 180,
        restingFloor: Double = 1_500
    ) -> Self {
        Self(
            localDay: "2026-07-21",
            maintenanceKcal: 2_500,
            restingFloorKcal: restingFloor,
            selectedLossPoundsPerWeek: lossRate,
            smoothedWeightPounds: weight,
            activeEnergyTodayKcal: activeToday,
            activeEnergyBaselineKcal: activeBaseline
        )
    }
}
```

```swift
// FondTests/Targeting/TargetEngineTests.swift
func testCreditsHalfOfOnlyExcessActivity() {
    let result = TargetEngine.calculate(.fixture(activeToday: 700, activeBaseline: 400))
    XCTAssertEqual(result.activityCreditKcal, 150, accuracy: 0.001)
}

func testCapsActivityCreditAtThreeHundred() {
    let result = TargetEngine.calculate(.fixture(activeToday: 1_400, activeBaseline: 400))
    XCTAssertEqual(result.activityCreditKcal, 300, accuracy: 0.001)
}

func testNeverSubtractsForLowActivity() {
    let result = TargetEngine.calculate(.fixture(activeToday: 100, activeBaseline: 400))
    XCTAssertEqual(result.activityCreditKcal, 0)
}

func testMarksRateAboveOnePercentAggressive() {
    let result = TargetEngine.calculate(.fixture(lossRate: 2, weight: 180, restingFloor: 1_200))
    XCTAssertEqual(result.safety, .aggressive)
}
```

- [ ] **Step 2: Run the target tests and verify red**

Run:

```bash
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -only-testing:FondTests/Targeting CODE_SIGNING_ALLOWED=NO
```

Expected: compile failure for missing engines.

- [ ] **Step 3: Implement the pure engines**

Implement `RestingEnergyEstimator.mifflinStJeor(profile:asOf:)` as `10 × kg + 6.25 × cm − 5 × age + 5` for male and the same expression minus 161 for female. Return `nil` for `.notSet`, invalid height/weight, or a future birth date so onboarding can request a valid fallback profile instead of guessing.

```swift
// Fond/Targeting/TargetEngine.swift
enum TargetEngine {
    static let calculationVersion = 1

    static func calculate(_ input: TargetInput) -> DailyTarget {
        precondition((0.25...2.0).contains(input.selectedLossPoundsPerWeek))
        let deficit = input.selectedLossPoundsPerWeek * 3_500 / 7
        let excess = max(0, input.activeEnergyTodayKcal - input.activeEnergyBaselineKcal)
        let activityCredit = min(300, excess * 0.5)
        let target = input.maintenanceKcal - deficit + activityCredit
        let percent = input.selectedLossPoundsPerWeek / input.smoothedWeightPounds * 100
        let safety: TargetSafety = target < input.restingFloorKcal
            ? .belowRestingFloor
            : (percent > 1 ? .aggressive : .recommended)
        return DailyTarget(
            localDay: input.localDay,
            maintenanceKcal: input.maintenanceKcal,
            desiredDeficitKcal: deficit,
            activityCreditKcal: activityCredit,
            targetKcal: target,
            weeklyBodyWeightPercent: percent,
            safety: safety,
            calculationVersion: calculationVersion
        )
    }
}
```

Implement `WeightTrend.fit(_:)` by taking all pairwise slopes `(y2-y1)/(x2-x1)`, selecting their median, selecting the median intercept `y - slope*x`, and computing median absolute residual. Eligibility is true only when there are at least three points, span is at least 14 days, every adjacent gap is at most seven days, and residual is at most 1.5% of median weight.

Implement calibration with:

```swift
let observedMaintenance = averageConfirmedIntake - trend.weeklyChangePounds * 3_500 / 7
let rawChange = observedMaintenance - currentMaintenance
let appliedChange = abs(rawChange) < 50 ? 0 : min(100, max(-100, rawChange))
```

Return a hold decision whenever days, weights, trend eligibility, or anomaly checks fail. Store machine-readable reason codes and display copy separately.

```swift
struct TargetStore: Sendable {
    let database: AppDatabase

    func save(_ target: DailyTarget) throws
    func target(on localDay: String) throws -> DailyTarget?
    func save(_ decision: CalibrationDecision) throws
    func calibrationHistory() throws -> [CalibrationDecision]
}
```

- [ ] **Step 4: Cover invariants and run the targeting suite**

Add tests for 0.25 and 2.0 lb/week deficit conversion, below-resting safety precedence, duplicated weight days reduced to medians, a seven-day allowed gap, an eight-day rejected gap, residual threshold edges, negative weekly change increasing observed maintenance, ±100 caps, <50 holds, and incomplete days excluded.

Run the same targeting command. Expected: all targeting tests pass.

- [ ] **Step 5: Commit deterministic targeting**

```bash
git add Fond/Domain/Target.swift Fond/Targeting FondTests/Targeting
git commit -m "feat: calculate adaptive calorie targets"
```

---

### Task 4: HealthKit Authorization, Historical Import, and Incremental Sync

**Files:**
- Create: `Fond/Domain/HealthObservation.swift`
- Create: `Fond/Stores/HealthStore.swift`
- Create: `Fond/App/AppDependencies.swift`
- Create: `Fond/Health/HealthDataClient.swift`
- Create: `Fond/Health/HealthKitClient.swift`
- Create: `Fond/Health/HealthSyncService.swift`
- Create: `Fond/Health/HealthAggregator.swift`
- Create: `FondTests/Health/HealthSyncServiceTests.swift`
- Create: `FondTests/Health/HealthAggregatorTests.swift`

**Interfaces:**
- Produces: `HealthDataClient.requestAuthorization()`, `HealthDataClient.profile()`, `HealthDataClient.changes(metric:anchor:)`, `HealthSyncService.initialImport(now:)`, `HealthSyncService.refresh()`.
- Consumes: database transaction boundary from Task 2 and target inputs from Task 3.

- [ ] **Step 1: Write adapter-contract tests with a fake client**

```swift
protocol HealthDataClient: Sendable {
    func requestAuthorization() async throws
    func profile() async throws -> HealthProfile
    func changes(for metric: HealthMetric, anchor: Data?, since: Date?) async throws -> HealthChangeBatch
}

struct HealthChangeBatch: Sendable {
    let added: [HealthObservation]
    let deletedIDs: [UUID]
    let nextAnchor: Data
}
```

Test that a batch containing one addition, one deletion, and a new anchor is applied in one database transaction. Inject a store failure and assert that neither observations nor anchor changes persist.

- [ ] **Step 2: Run the Health sync tests and verify red**

Run:

```bash
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -only-testing:FondTests/Health CODE_SIGNING_ALLOWED=NO
```

Expected: compile failure for missing Health adapter and sync service.

- [ ] **Step 3: Implement HealthKit types and query bridging**

```swift
enum HealthMetric: String, CaseIterable, Codable, Hashable, Sendable {
    case bodyMass, bodyFatPercentage, height, basalEnergy, activeEnergy, workout, sleep
}

struct HealthObservation: Identifiable, Codable, Equatable, Sendable {
    let id: UUID
    let metric: HealthMetric
    let startAt: Date
    let endAt: Date
    let value: Double
    let canonicalUnit: String
    let sourceBundle: String
    let localDay: String
}
```

Map canonical units to kilograms, ratio for body fat, meters, kcal, seconds, and workout duration/energy. Bridge `HKAnchoredObjectQuery` to async with `withCheckedThrowingContinuation`; archive each `HKQueryAnchor` with secure coding and persist it only inside the same database transaction as additions and deletions.

Use `HKStatisticsQuery` or normalized source-reconciled observations for daily cumulative basal/active energy. For overlapping sleep intervals, choose the configured preferred source first, merge overlapping intervals from that source, and never sum simultaneous samples from multiple sources. Missing read access remains `.unavailable`, not zero.

```swift
import Observation

struct HealthStore: Sendable {
    let database: AppDatabase

    func apply(metric: HealthMetric, batch: HealthChangeBatch) throws
    func observations(metric: HealthMetric, from start: Date, through end: Date) throws -> [HealthObservation]
    func anchor(for metric: HealthMetric) throws -> Data?
}

@MainActor
@Observable
final class AppDependencies {
    let database: AppDatabase
    let healthClient: any HealthDataClient
    let healthSync: HealthSyncService

    static func live() throws -> AppDependencies
}
```

- [ ] **Step 4: Implement initial and foreground synchronization**

`initialImport(now:)` requests the prior 56 days, then derives baselines from the latest 28 valid days. `refresh()` uses saved anchors without a start date. Register observer queries as freshness hints and always refresh again when the app enters the foreground.

Add fixtures for Withings body mass, InBody body fat, Oura sleep, overlapping Apple sleep, duplicated active energy, deleted samples, missing basal energy, mixed imperial/metric units, daylight-saving transitions, and a partial current day.

Run the Health suite. Expected: all Health tests pass.

- [ ] **Step 5: Verify on a physical iPhone and commit**

Run the app with automatic signing, grant selected Health permissions, and verify that the imported counts and latest dates match Apple Health for weight, active energy, basal energy, and sleep. Deny one read type and confirm the app reports it unavailable.

```bash
git add Fond/Health Fond/App/AppDependencies.swift FondTests/Health
git commit -m "feat: import health history from HealthKit"
```

---

### Task 5: Resumable Onboarding and Provisional Target

**Files:**
- Modify: `Fond/App/AppDependencies.swift`
- Create: `Fond/App/AppRouter.swift`
- Modify: `Fond/App/FondApp.swift`
- Modify: `Fond/App/RootView.swift`
- Create: `Fond/Features/Onboarding/OnboardingView.swift`
- Create: `Fond/Features/Onboarding/OnboardingViewModel.swift`
- Create: `Fond/Features/Onboarding/OnboardingStep.swift`
- Create: `Fond/Features/Onboarding/GoalPaceView.swift`
- Create: `Fond/Features/Onboarding/HealthImportView.swift`
- Create: `FondTests/Onboarding/OnboardingViewModelTests.swift`
- Modify: `FondUITests/FondUITests.swift`

**Interfaces:**
- Produces: persisted onboarding state and first `DailyTarget`; `AppDependencies.live()` and `.uiTest()`.
- Consumes: settings/database, Health sync, and Target engine from Tasks 2–4.

- [ ] **Step 1: Write state-transition tests**

Test: privacy → Health authorization → import result → units/profile fallback → pace → safety acknowledgment → completed. Relaunch after every step and assert resume. Denied Health access must continue to profile entry; an aggressive pace requires acknowledgment; below-resting pace offers a slower selection and cannot be labeled recommended.

- [ ] **Step 2: Run onboarding tests and verify red**

Run:

```bash
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -only-testing:FondTests/Onboarding CODE_SIGNING_ALLOWED=NO
```

Expected: compile failure for missing onboarding types.

- [ ] **Step 3: Implement the view model as an explicit state machine**

```swift
enum OnboardingStep: String, Codable, Sendable {
    case privacy, healthAccess, healthImport, unitsAndProfile, goalPace, safetyAcknowledgment, complete
}

enum HealthAvailability: Equatable, Sendable {
    case unknown, importing, available, partial(missing: Set<HealthMetric>), unavailable
}
```

```swift
import Observation

@MainActor
@Observable
final class OnboardingViewModel {
    private(set) var step: OnboardingStep
    private(set) var healthAvailability: HealthAvailability = .unknown
    var selectedLossRate = 1.0
    var hasAcknowledgedAggressiveRate = false

    func continueFromPrivacy() async
    func requestHealthAccess() async
    func saveFallbackProfile(_ profile: HealthProfile) async throws
    func saveGoal() async throws
}
```

Persist each completed step before advancing. The UI renders state and delegates effects to the view model; views do not call HealthKit or GRDB directly.

- [ ] **Step 4: Build the approved editorial onboarding UI and run UI tests**

Use one decision per screen, real explanatory copy, Dynamic Type, VoiceOver labels, and reduce-motion-safe transitions. Add launch arguments for deterministic UI-test dependencies and screenshots.

Run:

```bash
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -only-testing:FondUITests/FondUITests/testOnboardingWithoutHealth CODE_SIGNING_ALLOWED=NO
```

Expected: onboarding completes and Today displays a provisional target.

- [ ] **Step 5: Commit onboarding**

```bash
git add Fond/App Fond/Features/Onboarding FondTests/Onboarding FondUITests
git commit -m "feat: onboard personal calorie goals"
```

---

### Task 6: Manual Meals, Today, History, and Complete-Day Semantics

**Files:**
- Create: `Fond/Features/Today/TodayView.swift`
- Create: `Fond/Features/Today/TodayViewModel.swift`
- Create: `Fond/Features/History/HistoryView.swift`
- Create: `Fond/Features/History/HistoryViewModel.swift`
- Create: `Fond/Features/Capture/ManualMealEditor.swift`
- Create: `Fond/Features/Capture/MealEditorViewModel.swift`
- Create: `Fond/App/MainTabView.swift`
- Create: `FondTests/Features/TodayViewModelTests.swift`
- Create: `FondTests/Features/HistoryViewModelTests.swift`
- Modify: `FondUITests/FondUITests.swift`

**Interfaces:**
- Produces: confirmed manual meals, live daily totals, editable history, explicit complete-day records.
- Consumes: Meal/Settings/Target stores and Target engine.

- [ ] **Step 1: Write failing behavioral tests**

Test that saving a 650 kcal meal updates Today atomically, editing it to 700 updates the total without duplication, deleting it removes items, an incomplete day is absent from calibration input, and marking complete is explicit and reversible.

- [ ] **Step 2: Run feature tests and verify red**

Run the two feature test classes. Expected: compile failure for missing view models.

- [ ] **Step 3: Implement repositories-first view models**

```swift
@MainActor
@Observable
final class TodayViewModel {
    private(set) var target: DailyTarget?
    private(set) var meals: [Meal] = []
    private(set) var confirmedCalories = 0.0
    var caloriesRemaining: Double { max(0, (target?.targetKcal ?? 0) - confirmedCalories) }

    func start() async
    func refresh() async
}
```

Use one GRDB `ValueObservation` to fetch the day's meals, total, target, and completeness from one consistent database snapshot. `HistoryViewModel` groups by stored `localDay`; changing time zones does not silently move historical meals between days.

- [ ] **Step 4: Implement the three-tab shell and manual flow**

Today leads with guidance/target, remaining calories, explanation disclosure, and meal list. History supports edit/delete and day-complete control. Trends may show an intentional empty state until Task 7. The capture button opens manual entry now and will add camera modes in Task 10.

Run UI tests for manual add/edit/delete, app relaunch persistence, and complete-day toggling. Expected: all pass.

- [ ] **Step 5: Commit the usable local tracker**

```bash
git add Fond/App/MainTabView.swift Fond/Features/Today Fond/Features/History Fond/Features/Capture FondTests/Features FondUITests
git commit -m "feat: track daily meals locally"
```

---

### Task 7: Weekly Calibration, Coach Guidance, and Trends

**Files:**
- Create: `Fond/Coaching/CoachEngine.swift`
- Create: `Fond/Features/Trends/TrendsView.swift`
- Create: `Fond/Features/Trends/TrendsViewModel.swift`
- Create: `Fond/Features/Trends/WeightTrendChart.swift`
- Create: `Fond/Features/Today/TargetExplanationView.swift`
- Create: `FondTests/Coaching/CoachEngineTests.swift`
- Create: `FondTests/Features/TrendsViewModelTests.swift`
- Modify: `Fond/App/MainTabView.swift`

**Interfaces:**
- Produces: `CoachEngine.guidance(for:)`, weekly review, persisted calibration decisions, target explanation.
- Consumes: Health aggregates, complete meals, Target/Calibration engines, and target audit store.

- [ ] **Step 1: Write coaching and weekly-review tests**

```swift
struct CoachContext: Equatable, Sendable {
    let target: DailyTarget
    let caloriesLogged: Double
    let sleepSecondsLastNight: Double?
    let sleepBaselineSeconds: Double?
    let trackingCompleteDays: Int
}

enum CoachMessageCode: String, Codable, Sendable {
    case onTrack, expectMoreHunger, targetProvisional, insufficientTracking, targetAdjusted
}
```

Assert that short sleep can add `.expectMoreHunger` but leaves the same `DailyTarget`; insufficient tracking holds calibration; an eligible −1.7 lb/week trend produces the formula-defined observed maintenance and a capped adjustment with an audit record.

- [ ] **Step 2: Run coaching/trend tests and verify red**

Run the two test classes. Expected: compile failure for missing coach and trends types.

- [ ] **Step 3: Implement bounded coaching rules and weekly orchestration**

The coach returns message codes plus interpolated factual values; it cannot emit arbitrary health claims. The weekly orchestrator loads one consistent evidence snapshot, calls `WeightTrend` and `CalibrationEngine`, saves the decision, and regenerates future targets without rewriting historical targets.

- [ ] **Step 4: Build Trends and target explanation UI**

Show smoothed weight, average confirmed intake, average target, estimated deficit, complete-day count, weigh-in count, eligibility, and adjustment reason. Render an accessible Swift Charts line with a textual summary. “Why this number?” lists maintenance, deficit, activity baseline, activity credit, last calibration, and safety state.

Run view-model tests, UI navigation tests, VoiceOver audit, and dark-mode screenshots. Expected: all pass with no target change caused by sleep.

- [ ] **Step 5: Commit coaching and trends**

```bash
git add Fond/Coaching Fond/Features/Trends Fond/Features/Today/TargetExplanationView.swift FondTests/Coaching FondTests/Features Fond/App/MainTabView.swift FondUITests
git commit -m "feat: explain calorie and weight trends"
```

---

### Task 8: Versioned Meal-Analysis Worker Contract

**Files:**
- Create: `MealAnalyzer/package.json`
- Create: `MealAnalyzer/tsconfig.json`
- Create: `MealAnalyzer/vitest.config.ts`
- Create: `MealAnalyzer/wrangler.jsonc`
- Create: `MealAnalyzer/src/contracts.ts`
- Create: `MealAnalyzer/src/model.ts`
- Create: `MealAnalyzer/src/errors.ts`
- Create: `MealAnalyzer/src/index.ts`
- Create: `MealAnalyzer/test/contracts.test.ts`
- Create: `MealAnalyzer/test/model.test.ts`

**Interfaces:**
- Produces: `POST /v1/analyze` contract and `MealAnalysisV1`; `VisionModel.analyze(request)`.
- Consumes: OpenAI Responses API; auth middleware is added in Task 9.

- [ ] **Step 1: Pin Worker dependencies and write failing schema tests**

```json
{
  "name": "fond-meal-analyzer",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc --noEmit",
    "types": "wrangler types src/env.d.ts",
    "types:check": "wrangler types --check",
    "dry-run": "wrangler deploy --dry-run"
  },
  "dependencies": {
    "ajv": "8.20.0",
    "node-app-attest": "1.0.1",
    "openai": "6.48.0"
  },
  "devDependencies": {
    "@cloudflare/vitest-pool-workers": "0.18.6",
    "typescript": "7.0.2",
    "vitest": "4.1.10",
    "wrangler": "4.112.0"
  }
}
```

```ts
export type MealAnalysisV1 = {
  schemaVersion: 1;
  model: string;
  items: Array<{
    name: string;
    amount: number;
    unit: string;
    calories: number;
    proteinGrams: number | null;
    carbohydrateGrams: number | null;
    fatGrams: number | null;
    confidence: "low" | "medium" | "high";
  }>;
  nutritionLabel: {
    servingSizeAmount: number;
    servingSizeUnit: string;
    servingsPerContainer: number | null;
    caloriesPerServing: number;
    proteinGramsPerServing: number | null;
    carbohydrateGramsPerServing: number | null;
    fatGramsPerServing: number | null;
    confidence: "low" | "medium" | "high";
  } | null;
  calorieRange: { lower: number; upper: number };
  clarificationPrompts: Array<{
    code: "oil" | "dressing" | "sauce" | "beverage" | "portion" | "label_field";
    question: string;
  }>;
};
```

Test strict rejection of extra properties, negative calories, inverted ranges, unsupported schema versions, missing nullable macro fields, unknown prompt codes, a non-null label object in meal mode, and a missing label object in nutrition-label mode.

- [ ] **Step 2: Run Worker tests and verify red**

Run:

```bash
cd MealAnalyzer
npm install
npm test
```

Expected: failures for missing validator and model client.

- [ ] **Step 3: Implement strict contracts and model client**

Use one JSON Schema object as the source for both AJV validation and OpenAI Structured Outputs. All object properties are required, optional values use `null`, and every object sets `additionalProperties: false`.

```ts
export interface AnalyzeRequestV1 {
  requestId: string;
  mode: "meal" | "nutrition_label";
  imageBase64: string;
  mimeType: "image/jpeg";
  hints: string | null;
  challenge: string;
}

export interface VisionModel {
  analyze(request: AnalyzeRequestV1): Promise<MealAnalysisV1>;
}
```

`OpenAIVisionModel` sends `input_text` plus a base64 data URL as `input_image`, uses `detail: "high"` for labels and `detail: "auto"` for meals, sets `store: false`, requests strict JSON Schema output from `gpt-4.1-mini`, and validates `response.output_text` again with AJV. Handle refusal, incomplete output, invalid JSON, timeout, and upstream non-2xx as stable privacy-safe error codes.

- [ ] **Step 4: Implement the unauthenticated test harness and verify**

The router accepts a dependency-injected fake `VisionModel` in tests. Enforce JSON content type, 4 MB decoded-image limit, supported MIME types, UUID request IDs, and no logging of request/response bodies. Task 9 replaces the temporary test-only auth gate before any deployment.

Run:

```bash
npm test
npm run typecheck
npm run types
npm run dry-run
```

Expected: all tests and typecheck pass; dry run succeeds.

- [ ] **Step 5: Commit the analyzer contract**

```bash
git add MealAnalyzer
git commit -m "feat: define private meal analysis contract"
```

---

### Task 9: App Attest and Per-Installation Security State

**Files:**
- Create: `MealAnalyzer/src/appAttest.ts`
- Create: `MealAnalyzer/src/InstallationSecurity.ts`
- Create: `MealAnalyzer/test/appAttest.test.ts`
- Create: `MealAnalyzer/test/security.test.ts`
- Modify: `MealAnalyzer/src/index.ts`
- Modify: `MealAnalyzer/wrangler.jsonc`
- Create: `Fond/Analyzer/AppAttestClient.swift`
- Create: `FondTests/Analyzer/AppAttestClientTests.swift`

**Interfaces:**
- Produces: `POST /v1/attest/challenge`, `POST /v1/attest`, authenticated `POST /v1/analyze`; Swift `AppAttestClient.authorizedRequest(body:path:)`.
- Consumes: `node-app-attest`, `DCAppAttestService`, and Worker contract from Task 8.

- [ ] **Step 1: Write replay and counter tests**

Test challenge expiry, challenge single use, invalid App ID hash, unknown key, request-body tampering, repeated assertion counter, duplicate request ID, exact replay, and two concurrent assertions where only the monotonic counter winner succeeds. Use a verifier protocol and deterministic fake cryptographic verifier for Worker unit tests; reserve captured real-device fixtures for integration tests.

- [ ] **Step 2: Configure one Durable Object per App Attest key**

```jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "fond-meal-analyzer",
  "main": "src/index.ts",
  "compatibility_date": "2026-07-21",
  "compatibility_flags": ["nodejs_compat"],
  "durable_objects": {
    "bindings": [{ "name": "INSTALLATIONS", "class_name": "InstallationSecurity" }]
  },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["InstallationSecurity"] }],
  "vars": {
    "BUNDLE_IDENTIFIER": "com.blockmengroup.fond",
    "OPENAI_MODEL": "gpt-4.1-mini",
    "ENVIRONMENT": "production"
  },
  "observability": { "enabled": true, "head_sampling_rate": 1 }
}
```

The Durable Object SQLite schema contains only `keyId`, `publicKey`, `receipt`, `signCount`, `createdAt`, `lastUsedAt`, challenge hashes/expiry/consumption, and recent request IDs/expiry. It contains no image, hints, model result, health value, goal, meal, or personal identifier.

The client generates a key before requesting its first challenge, and every challenge request includes that key ID. Route with `env.INSTALLATIONS.getByName(keyId)` so attestation and all later assertions for one installation serialize through the same object.

- [ ] **Step 3: Implement attestation/assertion verification**

Wrap `verifyAttestation` and `verifyAssertion` from `node-app-attest` behind:

```ts
export interface AppAttestVerifier {
  verifyAttestation(input: AttestationInput): { keyId: string; publicKey: string; receipt: string | null };
  verifyAssertion(input: AssertionInput): { signCount: number };
}
```

The DO issues `crypto.getRandomValues` challenges with five-minute expiry, consumes them exactly once, validates the Apple chain/App ID/key ID through the library, persists the validated public key, reconstructs the exact canonical request payload, recalculates `imageSHA256` from the decoded JPEG and rejects a mismatch, verifies the assertion, and atomically advances `signCount`. Use DO RPC methods rather than a DO `fetch()` handler. Production always uses `ENVIRONMENT=production`.

For local physical-device verification, start Wrangler as a persistent harness-managed process with arguments `dev --ip 0.0.0.0 --var ENVIRONMENT:development`, then create the ignored device URL override:

```bash
LAN_IP=$(ipconfig getifaddr en0)
printf 'ANALYZER_BASE_URL = http:/$()/%s:8787\n' "$LAN_IP" > Config/Debug.local.xcconfig
```

- [ ] **Step 4: Implement the Swift App Attest client**

```swift
protocol AppAttesting: Sendable {
    var isSupported: Bool { get }
    func generateKey() async throws -> String
    func attestKey(_ keyId: String, clientDataHash: Data) async throws -> Data
    func generateAssertion(_ keyId: String, clientDataHash: Data) async throws -> Data
}
```

Store only `keyId` in Keychain. Build canonical JSON with sorted keys for `{requestId, mode, mimeType, imageSHA256, hints, challenge}`; hash those bytes with CryptoKit; generate the assertion; send key ID/assertion in headers and the canonical fields in the body. On server `401 key_invalid`, delete the key and perform one fresh attestation before surfacing failure. Production has no bypass. UI tests inject a fake attester.

- [ ] **Step 5: Run security suites and commit**

Run:

```bash
cd MealAnalyzer && npm test && npm run typecheck && npm run dry-run
cd ..
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -only-testing:FondTests/Analyzer CODE_SIGNING_ALLOWED=NO
```

Expected: all replay/counter/client tests pass and Worker dry run succeeds.

```bash
git add MealAnalyzer Fond/Analyzer/AppAttestClient.swift FondTests/Analyzer
git commit -m "feat: authenticate meal analysis requests"
```

---

### Task 10: Camera, Offline Queue, Analysis Confirmation, and Recipes

**Files:**
- Create: `Fond/Analyzer/AnalyzerClient.swift`
- Create: `Fond/Analyzer/PendingAnalysisQueue.swift`
- Create: `Fond/Capture/CameraPicker.swift`
- Create: `Fond/Capture/ImageProcessor.swift`
- Create: `Fond/Features/Capture/CaptureView.swift`
- Create: `Fond/Features/Capture/AnalysisConfirmationView.swift`
- Create: `Fond/Features/Capture/AnalysisViewModel.swift`
- Create: `Fond/Features/Capture/NutritionLabelConfirmationView.swift`
- Create: `Fond/Domain/Recipe.swift`
- Create: `Fond/Stores/RecipeStore.swift`
- Modify: `Fond/Database/Migrations.swift`
- Create: `FondTests/Database/RecipeMigrationTests.swift`
- Create: `FondTests/Analyzer/PendingAnalysisQueueTests.swift`
- Create: `FondTests/Capture/ImageProcessorTests.swift`
- Create: `FondTests/Features/AnalysisViewModelTests.swift`
- Modify: `Fond/Features/Today/TodayView.swift`
- Modify: `FondUITests/FondUITests.swift`

**Interfaces:**
- Produces: camera/label/manual capture modes, durable pending queue, confirm-before-save flow, reusable recipes.
- Consumes: authenticated analyzer client, image filesystem, MealStore, and approved contract.

- [ ] **Step 1: Write queue and confirmation tests**

Test orientation correction, 1,600-pixel longest-edge resize, JPEG compression under 4 MB, pending draft persisted before network I/O, relaunch recovery, retry schedule of 1/5/30 minutes then manual retry, idempotent success, malformed response retained as draft, low-confidence emphasis, label servings multiplication, hidden-calorie prompts, correction persistence, and recipe creation from confirmed items.

- [ ] **Step 2: Run capture/analyzer tests and verify red**

Run the Analyzer, Capture, and AnalysisViewModel test groups. Expected: compile failure for missing queue/client/image processor.

- [ ] **Step 3: Implement local-first capture orchestration**

```swift
actor PendingAnalysisQueue {
    func enqueue(mealID: UUID, imageURL: URL, mode: MealCaptureMode, hints: String?) async throws -> UUID
    func process(requestID: UUID) async
    func processEligible(now: Date) async
    func retryNow(requestID: UUID) async
}
```

Order is invariant: write image atomically → save meal draft and pending row transactionally → attempt network. A network result updates the meal to `.awaitingConfirmation`; only the confirmation action replaces candidate fields with user-approved items and sets `.confirmed`. Never delete the local image on failed analysis.

Add migration `v2-recipes` with `recipes(id, name, createdAt, updatedAt)` and `recipeItems(id, recipeId, position, name, amount, unit, calories, proteinGrams, carbohydrateGrams, fatGrams)`, including a cascading foreign key from items to recipes and nonnegative checks on amounts and nutrients. `RecipeStore.save(_:)` replaces a recipe and its ordered items in one transaction.

- [ ] **Step 4: Build the camera and correction experience**

Use `UIImagePickerController` for camera capture and `PhotosPicker` for library selection. Normalize every source image to orientation-correct JPEG before enqueueing, so the server contract accepts only `image/jpeg`. Meal mode asks for plate framing; label mode asks for the full Nutrition Facts panel. Confirmation shows item rows, portion editors, calories, macros, field confidence, total range, and targeted hidden-calorie prompts. Nutrition-label confirmation reads the contract's `nutritionLabel` object, shows extracted serving size, asks consumed servings, and performs multiplication in local deterministic code.

Add “save as recipe” after confirmation and “use recipe” in manual capture. Corrections are never overwritten by re-analysis.

- [ ] **Step 5: Run full capture verification and commit**

Run unit/UI tests, then on a real iPhone verify meal photo, label photo, airplane-mode capture, app kill/relaunch, retry, correction, save, and image orientation.

```bash
git add Fond/Analyzer Fond/Capture Fond/Features/Capture Fond/Domain/Recipe.swift Fond/Stores/RecipeStore.swift Fond/Database/Migrations.swift Fond/Features/Today FondTests FondUITests
git commit -m "feat: confirm meals from photos"
```

---

### Task 11: Export, Reset, Accessibility, and Impeccable Visual Refinement

**Files:**
- Create: `Fond/Design/FondTheme.swift`
- Create: `Fond/Design/Components/EditorialCard.swift`
- Create: `Fond/Design/Components/PrimaryActionButton.swift`
- Create: `Fond/Design/Components/ConfidenceBadge.swift`
- Create: `Fond/Design/Components/MetricRow.swift`
- Create: `Fond/Export/DataExporter.swift`
- Create: `Fond/Reset/ResetService.swift`
- Create: `Fond/Features/Settings/SettingsView.swift`
- Create: `Fond/Features/Settings/SettingsViewModel.swift`
- Create: `FondTests/Export/DataExporterTests.swift`
- Create: `FondTests/Reset/ResetServiceTests.swift`
- Modify: all feature views created in Tasks 5–10

**Interfaces:**
- Produces: JSON/CSV export, irreversible local reset, consistent accessible design system.
- Consumes: every local store and app-private image directory.

- [ ] **Step 1: Write export, reset, and image-policy tests**

Export tests assert stable UTF-8 JSON/CSV headers, canonical units, target calculation versions, calibration reasons, confirmed meals, and exclusion of binary images. Reset tests assert database rows and app-owned images are removed, Keychain App Attest key is removed, HealthKit data is untouched, and partial filesystem failure remains retryable without resurrecting database data. Image-policy tests assert that the default retains a confirmed meal's source image, the delete-after-confirmation setting removes it only after the meal transaction commits, and pending/failed analyses always retain their source image.

- [ ] **Step 2: Run export/reset tests and verify red**

Run the two test groups. Expected: compile failure for missing services.

- [ ] **Step 3: Implement export, reset, and settings**

```swift
struct DataExporter: Sendable {
    func exportJSON(to directory: URL) async throws -> URL
    func exportCSV(to directory: URL) async throws -> [URL]
}

struct ResetService: Sendable {
    func resetAllLocalData() async throws
}
```

Export to a temporary directory and present the system share sheet. Settings exposes Health availability, goal pace, units, retain-versus-delete-after-confirmation image policy, export, and reset. Reset requires typed confirmation `DELETE`, closes database access, removes the SQLite/WAL/SHM files and image directory, clears app settings and App Attest key, then returns to onboarding.

- [ ] **Step 4: Run the visual refinement loop**

Load `ce-frontend-design` and `frontend-design`. Establish semantic theme tokens rather than inline styling. Render Today, capture, confirmation, History, Trends, onboarding, and Settings at iPhone SE, iPhone 17 Pro, and iPhone 17 Pro Max sizes in light/dark mode and at default/XXXL Dynamic Type.

For each screen:

```bash
mkdir -p .artifacts/screenshots
xcrun simctl io booted screenshot .artifacts/screenshots/today-light-default.png
xcrun simctl io booted screenshot .artifacts/screenshots/confirmation-dark-xxxl.png
```

Compare against the approved coach-first mockups. Fix hierarchy, spacing, type scale, contrast, tap targets, empty/loading/error states, keyboard avoidance, VoiceOver order, reduce-motion behavior, and chart alternatives. Repeat until no screen reads as a generic fitness card grid and every primary action is obvious.

- [ ] **Step 5: Run accessibility/UI tests and commit**

Run the full iOS test suite and real-device walkthrough. Expected: no clipped text at XXXL, all controls have meaningful labels, contrast is sufficient, and screenshots match the warm editorial direction.

```bash
git add Fond/Design Fond/Export Fond/Reset Fond/Features FondTests FondUITests
git commit -m "feat: finish private calorie tracking experience"
```

---

### Task 12: End-to-End Verification and Controlled Deployment

**Files:**
- Create: `FondUITests/EndToEndTests.swift`
- Create: `MealAnalyzer/test/endToEnd.test.ts`
- Modify: `Config/Release.local.xcconfig` locally only; do not commit
- Modify: `docs/superpowers/specs/2026-07-21-calorie-tracker-design.md` status only after all checks pass

**Interfaces:**
- Produces: a verified physical-iPhone build and deployed analyzer endpoint.
- Consumes: all prior tasks.

- [ ] **Step 1: Run every deterministic check before deployment**

```bash
xcodegen generate
xcodebuild test -project Fond.xcodeproj -scheme Fond -destination 'platform=iOS Simulator,name=iPhone 17 Pro' CODE_SIGNING_ALLOWED=NO
cd MealAnalyzer
npm test
npm run typecheck
npm run types:check
npm run dry-run
```

Expected: `** TEST SUCCEEDED **`; all Vitest tests pass; TypeScript and generated binding checks pass; Worker dry run succeeds.

- [ ] **Step 2: Configure secrets without exposing them**

Run interactively from `MealAnalyzer/`:

```bash
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put APPLE_TEAM_ID
```

The committed Worker configuration already sets `ENVIRONMENT` to `production`. Never put either secret value in source, shell history arguments, logs, test fixtures, or xcconfig files.

- [ ] **Step 3: Obtain explicit deployment approval, deploy, and bind the release URL**

Deployment is outward-facing. Ask for explicit approval immediately before this command:

```bash
npx wrangler deploy
```

Copy the exact HTTPS URL printed by Wrangler into untracked `Config/Release.local.xcconfig` with an interactive prompt:

```bash
read -r -p "Worker HTTPS URL: " ANALYZER_BASE_URL
printf 'ANALYZER_BASE_URL = %s\n' "$ANALYZER_BASE_URL" > ../Config/Release.local.xcconfig
```

Do not commit this environment-specific file.

- [ ] **Step 4: Exercise the complete physical-device story**

On a signed Release build installed on the target iPhone:

1. Complete onboarding and select the desired pace.
2. Verify 56-day Health import and 28-day baselines against Apple Health.
3. Capture and correct one homemade meal.
4. Capture and correct one nutrition label with a non-one serving amount.
5. Capture offline, kill the app, relaunch online, and retry.
6. Mark 14 fixture-backed days complete and verify calibration eligibility/hold/change cases in the test build.
7. Confirm poor sleep changes copy but not target math.
8. Export JSON/CSV and inspect canonical values.
9. Reset and confirm only app-owned local data is removed.
10. Inspect Worker logs and Durable Object storage to confirm no image, hint, meal result, health value, or goal is retained.

Expected: all 15 acceptance criteria in the design spec are observed.

- [ ] **Step 5: Mark the specification implemented and commit verification artifacts that contain no personal data**

Change spec status to `Implemented and verified` only after Step 4 passes. Commit sanitized test fixtures and the status change; never commit personal screenshots, meal photos, exports, HealthKit values, secrets, Worker state, or `.artifacts/`.

```bash
git add docs/superpowers/specs/2026-07-21-calorie-tracker-design.md FondUITests/EndToEndTests.swift MealAnalyzer/test/endToEnd.test.ts
git commit -m "test: verify Fond end to end"
```

## Implementation Order and Review Gates

1. Tasks 1–3 create a compilable local data and targeting core.
2. Tasks 4–7 create a fully useful manual, Health-connected calorie tracker before any remote dependency exists.
3. Tasks 8–9 create and secure the analyzer independently; do not deploy before both security suites pass.
4. Task 10 joins the two systems through a versioned contract and preserves offline/manual operation.
5. Tasks 11–12 refine the product, verify every acceptance criterion, and perform the only outward-facing action behind explicit approval.

Each task gets a fresh correctness review before the next task starts. Tasks 3, 4, 9, and 10 additionally require security/data-integrity review because they control calorie decisions, health import, request authentication, or durable meal state.
