import Foundation
import GRDB
import UIKit
import XCTest
@testable import Fond

private let testModelProvenance = "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4@dc5f0b0bfddf8b6e0f5891475be9af05b80126fe#nvfp4"

@MainActor
final class AnalysisViewModelTests: XCTestCase {
    func testMealCaptureContextBuildsExplicitModelEvidence() {
        XCTAssertNil(MealCaptureContext().analysisHints)
        XCTAssertEqual(
            MealCaptureContext(occasion: .lunch).analysisHints,
            "Meal occasion: Lunch."
        )
        XCTAssertEqual(
            MealCaptureContext(
                occasion: .dinner,
                details: "  salmon, rice, and roasted broccoli  "
            ).analysisHints,
            "Meal occasion: Dinner. User description: salmon, rice, and roasted broccoli"
        )
        let context = MealCaptureContext(
            occasion: .breakfast,
            details: "oatmeal and berries"
        )
        XCTAssertNil(context.analysisHints(for: .nutritionLabel))
        XCTAssertEqual(
            context.analysisHints(for: .meal),
            "Meal occasion: Breakfast. User description: oatmeal and berries"
        )
    }

    func testCandidateIsUntrustedAndHighlightsLowConfidenceAndPrompts() async throws {
        let fixture = try AnalysisFixture(result: mealCandidate(confidence: .low))
        let requestID = try await fixture.enqueue(mode: .meal)
        let model = fixture.model()

        await model.load(requestID: requestID)

        XCTAssertEqual(model.phase, .awaitingConfirmation)
        XCTAssertEqual(model.meal?.state, .awaitingConfirmation)
        XCTAssertEqual(model.lowConfidenceItemIDs, Set(model.meal?.items.map(\.id) ?? []))
        XCTAssertEqual(model.clarificationPrompts.map(\.question), [
            "Was oil or butter used in cooking?",
            "Was there a sauce that is hard to see?",
        ])
        XCTAssertEqual(model.totalRange, CalorieRange(lower: 430, upper: 620))
    }

    func testCorrectionPersistsAndReanalysisCannotOverwriteIt() async throws {
        let fixture = try AnalysisFixture(result: mealCandidate(calories: 500))
        let requestID = try await fixture.enqueue(mode: .meal)
        let model = fixture.model()
        await model.load(requestID: requestID)
        var corrected = try XCTUnwrap(model.meal?.items.first)
        corrected.name = "Chicken bowl with avocado"
        corrected.amount = 1.5
        corrected.calories = 680
        corrected.proteinGrams = 42

        try await model.updateItem(corrected)

        let relaunched = fixture.model()
        await relaunched.load(requestID: requestID)
        await relaunched.awaitCatalogueResolution()
        assertCorrectionSurvived(relaunched.meal?.items.first, matching: corrected)

        await fixture.queue.process(requestID: requestID)
        let afterDuplicateResult = fixture.model()
        await afterDuplicateResult.load(requestID: requestID)
        await afterDuplicateResult.awaitCatalogueResolution()
        assertCorrectionSurvived(afterDuplicateResult.meal?.items.first, matching: corrected)

        try afterDuplicateResult.confirm()
        let confirmed = try XCTUnwrap(fixture.mealStore.fetchMeal(id: fixture.mealID))
        XCTAssertEqual(confirmed.state, .confirmed)
        assertCorrectionSurvived(confirmed.items.first, matching: corrected)
        XCTAssertNotNil(confirmed.confirmedAt)
        XCTAssertEqual(confirmed.calorieRange, CalorieRange(lower: 680, upper: 680))
    }

    /// Catalogue resolution may attach a per-unit basis to a corrected item so
    /// its quantity stays adjustable, but it must never restate the figures the
    /// user chose. Whole-struct equality would fail on the added basis and hide
    /// that distinction.
    private func assertCorrectionSurvived(
        _ actual: MealItem?,
        matching expected: MealItem,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        guard let actual else {
            XCTFail("The corrected item is missing", file: file, line: line)
            return
        }
        XCTAssertEqual(actual.id, expected.id, file: file, line: line)
        XCTAssertEqual(actual.name, expected.name, file: file, line: line)
        XCTAssertEqual(actual.amount, expected.amount, file: file, line: line)
        XCTAssertEqual(actual.unit, expected.unit, file: file, line: line)
        XCTAssertEqual(actual.calories, expected.calories, file: file, line: line)
        XCTAssertEqual(actual.proteinGrams, expected.proteinGrams, file: file, line: line)
        XCTAssertEqual(
            actual.carbohydrateGrams, expected.carbohydrateGrams, file: file, line: line
        )
        XCTAssertEqual(actual.fatGrams, expected.fatGrams, file: file, line: line)
        XCTAssertEqual(
            actual.nutritionProvenance?.sourceKind,
            expected.nutritionProvenance?.sourceKind,
            "Resolution must not relabel a corrected item's source",
            file: file,
            line: line
        )
    }

    func testNutritionLabelUsesLocalServingMultiplication() async throws {
        let fixture = try AnalysisFixture(result: labelCandidate())
        let requestID = try await fixture.enqueue(mode: .nutritionLabel)
        let model = fixture.model()
        await model.load(requestID: requestID)

        XCTAssertEqual(model.nutritionLabel?.servingSizeAmount, 30)
        XCTAssertEqual(model.nutritionLabel?.servingSizeUnit, "g")
        XCTAssertEqual(model.nutritionLabel?.servingsPerContainer, 4)
        try model.setConsumedServings(2.5)
        XCTAssertEqual(model.labelTotals?.calories, 400)
        XCTAssertEqual(model.labelTotals?.proteinGrams, 12.5)
        XCTAssertEqual(model.labelTotals?.carbohydrateGrams, 60)
        XCTAssertEqual(model.labelTotals?.fatGrams, 15)

        try model.confirm()

        let meal = try XCTUnwrap(fixture.mealStore.fetchMeal(id: fixture.mealID))
        let item = try XCTUnwrap(meal.items.first)
        XCTAssertEqual(item.amount, 75)
        XCTAssertEqual(item.unit, "g")
        XCTAssertEqual(item.calories, 400)
        XCTAssertEqual(item.proteinGrams, 12.5)
        XCTAssertEqual(meal.state, .confirmed)
    }

    func testNutritionLabelRejectsUnreasonableOrNonFiniteServingTotals() async throws {
        let fixture = try AnalysisFixture(result: labelCandidate())
        let requestID = try await fixture.enqueue(mode: .nutritionLabel)
        let model = fixture.model()
        await model.load(requestID: requestID)

        XCTAssertNoThrow(try model.setConsumedServings(100))
        XCTAssertThrowsError(try model.setConsumedServings(100.01))
        XCTAssertThrowsError(try model.setConsumedServings(.infinity))

        let overflowing = NutritionLabelAnalysis(
            servingSizeAmount: 1,
            servingSizeUnit: "serving",
            servingsPerContainer: nil,
            caloriesPerServing: Double.greatestFiniteMagnitude,
            proteinGramsPerServing: nil,
            carbohydrateGramsPerServing: nil,
            fatGramsPerServing: nil,
            confidence: .low
        )
        XCTAssertThrowsError(try overflowing.totals(consumedServings: 100))
    }

    func testUnavailableAnalyzerPreservesDraftAndExplainsConfigurationFailure() async throws {
        let fixture = try AnalysisFixture(steps: [
            .failure(.configurationUnavailable),
        ])
        let requestID = try await fixture.enqueue(mode: .meal)
        let model = fixture.model()

        await model.load(requestID: requestID)

        XCTAssertEqual(model.phase, .manualRetryRequired)
        XCTAssertEqual(
            model.errorMessage,
            "Private analysis isn’t configured in this build. Your saved entry stays put; you can search for the food by name instead."
        )
        XCTAssertFalse(model.isOffline)
        XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.imageURL.path))
    }

    func testConfirmedCorrectionsCanBeSavedAsOrderedRecipe() async throws {
        let fixture = try AnalysisFixture(result: mealCandidate(calories: 510))
        let requestID = try await fixture.enqueue(mode: .meal)
        let model = fixture.model()
        await model.load(requestID: requestID)
        try model.confirm()

        let recipe = try await model.saveRecipe(named: "Post-run bowl")

        XCTAssertEqual(recipe.name, "Post-run bowl")
        XCTAssertEqual(recipe.items.map(\.name), ["Chicken grain bowl"])
        XCTAssertEqual(recipe.items.map(\.calories), [510])
        XCTAssertEqual(try fixture.recipeStore.fetch(id: recipe.id), recipe)
    }

    func testOfflineFailureRemainsAvailableAcrossRelaunchAndCanRetry() async throws {
        let fixture = try AnalysisFixture(steps: [
            .failure(AnalyzerClientError.network(code: .notConnectedToInternet)),
            .success(mealCandidate()),
        ])
        let requestID = try await fixture.enqueue(mode: .meal)
        let offline = fixture.model()
        await offline.load(requestID: requestID)

        XCTAssertEqual(offline.phase, .waitingForRetry)
        XCTAssertTrue(offline.isOffline)
        XCTAssertNotNil(offline.meal)
        XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.imageURL.path))

        let relaunched = fixture.model()
        await relaunched.load(requestID: requestID)
        await relaunched.retryNow()

        XCTAssertEqual(relaunched.phase, .awaitingConfirmation)
        XCTAssertEqual(relaunched.meal?.state, .awaitingConfirmation)
    }


    func testUIImageSubmissionWritesThenAnalyzesDeterministicCapture() async throws {
        let fixture = try AnalysisFixture(result: mealCandidate())
        let model = fixture.model()
        let renderer = UIGraphicsImageRenderer(size: CGSize(width: 320, height: 240))
        let image = renderer.image { context in
            UIColor.brown.setFill()
            context.fill(CGRect(x: 0, y: 0, width: 320, height: 240))
        }

        await model.submit(image: image, mode: .meal, hints: nil)

        XCTAssertEqual(model.phase, .awaitingConfirmation)
        XCTAssertEqual(model.meal?.state, .awaitingConfirmation)
    }
    func testLifecycleAppliesImageRetentionWhenAnalysisIsConfirmed() async throws {
        let fixture = try AnalysisFixture(result: mealCandidate())
        try SettingsStore(database: fixture.database).set(
            ImageRetentionPolicy.deleteAfterConfirmation,
            for: ImageRetentionPolicy.settingsKey
        )
        let requestID = try await fixture.enqueue(mode: .meal)
        let model = fixture.model()
        await model.load(requestID: requestID)

        try model.confirm()

        XCTAssertFalse(FileManager.default.fileExists(atPath: fixture.imageURL.path))
        XCTAssertNil(try fixture.mealStore.fetchMeal(id: fixture.mealID)?.imageRelativePath)
    }

    func testLifecyclePersistsManualBarcodeAndRecipeConfirmations() async throws {
        let fixture = try AnalysisFixture(result: mealCandidate())
        let timestamp = Date(timeIntervalSince1970: 1_700_000_200)
        let item = MealItem(
            id: UUID(),
            name: "Lifecycle item",
            amount: 1,
            unit: "serving",
            calories: 320,
            proteinGrams: 18,
            carbohydrateGrams: 34,
            fatGrams: 12,
            confidence: .high,
            nutritionProvenance: .manual
        )
        let manual = Meal(
            id: UUID(),
            consumedAt: timestamp,
            localDay: "2023-11-14",
            mode: .manual,
            state: .confirmed,
            items: [item],
            calorieRange: nil,
            imageRelativePath: nil,
            analysisSchemaVersion: nil,
            confirmedAt: timestamp
        )
        let savedManual = try await fixture.lifecycle.confirmEdited(manual)
        let barcodeItem = MealItem(
            id: UUID(),
            name: item.name,
            amount: item.amount,
            unit: item.unit,
            calories: item.calories,
            proteinGrams: item.proteinGrams,
            carbohydrateGrams: item.carbohydrateGrams,
            fatGrams: item.fatGrams,
            confidence: item.confidence,
            nutritionProvenance: item.nutritionProvenance
        )
        let savedBarcode = try fixture.lifecycle.confirmSingleItem(
            item: barcodeItem,
            at: timestamp.addingTimeInterval(1),
            localDay: "2023-11-14"
        )
        let recipe = Recipe(
            name: "Lifecycle recipe",
            createdAt: timestamp,
            updatedAt: timestamp,
            items: [RecipeItem(
                name: item.name,
                amount: item.amount,
                unit: item.unit,
                calories: item.calories,
                proteinGrams: item.proteinGrams,
                carbohydrateGrams: item.carbohydrateGrams,
                fatGrams: item.fatGrams
            )]
        )
        let savedRecipe = try fixture.lifecycle.confirmRecipe(
            recipe,
            at: timestamp.addingTimeInterval(2),
            localDay: "2023-11-14"
        )

        for meal in [savedManual, savedBarcode, savedRecipe] {
            XCTAssertEqual(try fixture.mealStore.fetchMeal(id: meal.id), meal)
            XCTAssertEqual(meal.state, .confirmed)
            XCTAssertNil(meal.imageRelativePath)
        }
    }

    func testQuickLogSubmissionReturnsDurableIdentityBeforeDelayedAnalysisCompletes() async throws {
        let database = try AppDatabase.inMemory()
        let analyzer = DelayedQuickLogAnalyzer(result: mealCandidate())
        let directory = FileManager.default.temporaryDirectory
            .appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let acceptedAt = Date(timeIntervalSince1970: 1_700_000_000)
        let lifecycle = MealCaptureLifecycle(
            database: database,
            analyzer: analyzer,
            barcodeLookup: UnavailableBarcodeLookup(),
            imageDirectory: directory,
            fixedNow: acceptedAt
        )
        lifecycle.activate()

        let acceptance = try await lifecycle.submitQuickLog(hints: "  lentil soup and toast  ")

        let durable = try database.writer.read { db in
            try Row.fetchOne(
                db,
                sql: """
                SELECT
                    meals.id AS mealId,
                    meals.state AS mealState,
                    meals.consumedAt,
                    meals.localDay,
                    pendingAnalyses.requestId,
                    pendingAnalyses.hints,
                    pendingAnalyses.confirmationPolicy
                FROM meals
                JOIN pendingAnalyses ON pendingAnalyses.mealId = meals.id
                WHERE meals.id = ?
                """,
                arguments: [acceptance.mealID.uuidString]
            )
        }
        let row = try XCTUnwrap(durable)
        XCTAssertEqual(row["mealId"] as String, acceptance.mealID.uuidString)
        XCTAssertEqual(row["requestId"] as String, acceptance.requestID.uuidString)
        XCTAssertEqual(row["mealState"] as String, MealState.pendingAnalysis.rawValue)
        XCTAssertEqual(row["consumedAt"] as Date, acceptedAt)
        XCTAssertEqual(row["localDay"] as String, LocalDay.identifier(for: acceptedAt))
        XCTAssertEqual(row["hints"] as String, "lentil soup and toast")
        XCTAssertEqual(
            row["confirmationPolicy"] as String,
            PendingAnalysisConfirmationPolicy.autoConfirm.rawValue
        )

        while await analyzer.callCount() == 0 {
            await Task.yield()
        }
        XCTAssertEqual(
            try MealStore(database: database).fetchMeal(id: acceptance.mealID)?.state,
            .pendingAnalysis
        )

        await analyzer.release()
        for _ in 0..<200 {
            if try MealStore(database: database).fetchMeal(id: acceptance.mealID)?.state == .confirmed {
                break
            }
            await Task.yield()
        }
        XCTAssertEqual(
            try MealStore(database: database).fetchMeal(id: acceptance.mealID)?.state,
            .confirmed
        )
        lifecycle.deactivate()
    }

    func testRecoveryExcludesAutoConfirmRequestsBeforeCandidateOrdering() async throws {
        let database = try AppDatabase.inMemory()
        let analyzer = AnalysisModelAnalyzer(steps: [.success(mealCandidate())])
        let directory = FileManager.default.temporaryDirectory
            .appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let fixedNow = Date(timeIntervalSince1970: 1_700_000_000)
        let queue = PendingAnalysisQueue(
            database: database,
            analyzer: analyzer,
            imageDirectory: directory,
            fixedNow: fixedNow
        )
        let legacyRequestID = try insertLegacyTextRequest(
            database: database,
            at: fixedNow,
            hints: "legacy soup"
        )
        await queue.process(requestID: legacyRequestID)
        _ = try await queue.acceptQuickLog(
            hints: "newer quick log",
            consumedAt: fixedNow.addingTimeInterval(10),
            localDay: LocalDay.identifier(for: fixedNow.addingTimeInterval(10))
        )
        let lifecycle = MealCaptureLifecycle(
            database: database,
            analyzer: analyzer,
            barcodeLookup: UnavailableBarcodeLookup(),
            imageDirectory: directory,
            fixedNow: fixedNow
        )

        let recovered = await lifecycle.recoverLatestAnalysis()

        XCTAssertEqual(recovered?.requestID, legacyRequestID)
        XCTAssertEqual(recovered?.meal?.state, .awaitingConfirmation)
    }
}

private func insertLegacyTextRequest(
    database: AppDatabase,
    at timestamp: Date,
    hints: String
) throws -> UUID {
    let requestID = UUID()
    let mealID = UUID()
    try database.writer.write { db in
        try db.execute(
            sql: """
            INSERT INTO meals (id, consumedAt, localDay, mode, state)
            VALUES (?, ?, ?, ?, ?)
            """,
            arguments: [
                mealID.uuidString,
                timestamp,
                LocalDay.identifier(for: timestamp),
                MealCaptureMode.meal.rawValue,
                MealState.pendingAnalysis.rawValue,
            ]
        )
        try db.execute(
            sql: """
            INSERT INTO pendingAnalyses (
                requestId, mealId, mode, hints, createdAt, updatedAt, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            arguments: [
                requestID.uuidString,
                mealID.uuidString,
                MealCaptureMode.meal.rawValue,
                hints,
                timestamp,
                timestamp,
                PendingAnalysisStatus.pending.rawValue,
            ]
        )
    }
    return requestID
}

private struct AnalysisFixture {
    let database: AppDatabase
    let mealStore: MealStore
    let recipeStore: RecipeStore
    let analyzer: AnalysisModelAnalyzer
    let queue: PendingAnalysisQueue
    let lifecycle: MealCaptureLifecycle
    let directory: URL
    let mealID: UUID
    let imageURL: URL

    @MainActor
    init(result: AnalyzerResult) throws {
        try self.init(steps: [.success(result)])
    }

    @MainActor
    init(steps: [AnalysisModelAnalyzer.Step]) throws {
        database = try AppDatabase.inMemory()
        mealStore = MealStore(database: database)
        recipeStore = RecipeStore(database: database)
        analyzer = AnalysisModelAnalyzer(steps: steps)
        directory = FileManager.default.temporaryDirectory
            .appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        mealID = UUID()
        imageURL = directory.appending(path: "\(mealID.uuidString.lowercased()).jpg")
        try Data([0xff, 0xd8, 0xff, 0xd9]).write(to: imageURL, options: .atomic)
        queue = PendingAnalysisQueue(
            database: database,
            analyzer: analyzer,
            imageDirectory: directory,
            fixedNow: Date(timeIntervalSince1970: 1_700_000_000)
        )
        lifecycle = MealCaptureLifecycle(
            database: database,
            analyzer: analyzer,
            barcodeLookup: UnavailableBarcodeLookup(),
            imageDirectory: directory,
            fixedNow: Date(timeIntervalSince1970: 1_700_000_000)
        )
    }

    func enqueue(mode: MealCaptureMode) async throws -> UUID {
        try await queue.enqueue(
            mealID: mealID,
            imageURL: imageURL,
            mode: mode,
            hints: nil
        )
    }

    @MainActor
    func model() -> AnalysisViewModel {
        AnalysisViewModel(
            lifecycle: lifecycle,
            fixedNow: Date(timeIntervalSince1970: 1_700_000_100)
        )
    }
}

private actor AnalysisModelAnalyzer: MealAnalyzing {
    enum Step: Sendable {
        case success(AnalyzerResult)
        case failure(AnalyzerClientError)
    }

    private var steps: [Step]

    init(steps: [Step]) { self.steps = steps }

    func analyze(
        requestID: UUID,
        mode: MealCaptureMode,
        imageData: Data?,
        hints: String?
    ) async throws -> AnalyzerResult {
        guard !steps.isEmpty else { throw AnalyzerClientError.invalidResponse }
        switch steps.removeFirst() {
        case .success(let result): return result
        case .failure(let error): throw error
        }
    }
}

private actor DelayedQuickLogAnalyzer: MealAnalyzing {
    private let result: AnalyzerResult
    private var calls = 0
    private var continuation: CheckedContinuation<Void, Never>?

    init(result: AnalyzerResult) {
        self.result = result
    }

    func analyze(
        requestID: UUID,
        mode: MealCaptureMode,
        imageData: Data?,
        hints: String?
    ) async throws -> AnalyzerResult {
        calls += 1
        await withCheckedContinuation { continuation in
            self.continuation = continuation
        }
        return result
    }

    func callCount() -> Int {
        calls
    }

    func release() {
        continuation?.resume()
        continuation = nil
    }
}

private func mealCandidate(
    calories: Double = 500,
    confidence: EstimateConfidence = .medium
) -> AnalyzerResult {
    AnalyzerResult(
        schemaVersion: 3,
        model: testModelProvenance,
        items: [AnalyzerMealItem(
            name: "Chicken grain bowl",
            amount: 1,
            unit: "bowl",
            calories: calories,
            proteinGrams: 36,
            carbohydrateGrams: 58,
            fatGrams: 16,
            confidence: confidence
        )],
        nutritionLabel: nil,
        calorieRange: CalorieRange(lower: 430, upper: 620),
        clarificationPrompts: [
            AnalyzerClarificationPrompt(code: .oil, question: "Was oil or butter used in cooking?"),
            AnalyzerClarificationPrompt(code: .sauce, question: "Was there a sauce that is hard to see?"),
        ]
    )
}

private func labelCandidate() -> AnalyzerResult {
    AnalyzerResult(
        schemaVersion: 3,
        model: testModelProvenance,
        items: [],
        nutritionLabel: NutritionLabelAnalysis(
            servingSizeAmount: 30,
            servingSizeUnit: "g",
            servingsPerContainer: 4,
            caloriesPerServing: 160,
            proteinGramsPerServing: 5,
            carbohydrateGramsPerServing: 24,
            fatGramsPerServing: 6,
            confidence: .high
        ),
        calorieRange: CalorieRange(lower: 160, upper: 160),
        clarificationPrompts: []
    )
}
