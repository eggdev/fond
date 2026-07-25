import Foundation
import XCTest
@testable import Fond

private struct StubFoodSearch: FoodSearching {
    let result: Result<FoodSearchResult, FoodSearchClientError>

    func search(query: String, requestID: UUID) async throws -> FoodSearchResult {
        try result.get()
    }
}

private struct StubAnalyzer: MealAnalyzing {
    let item: AnalyzerMealItem?

    func analyze(
        requestID: UUID,
        mode: MealCaptureMode,
        imageData: Data?,
        hints: String?
    ) async throws -> AnalyzerResult {
        AnalyzerResult(
            schemaVersion: 3,
            model: "stub@0000000000000000000000000000000000000000#test",
            items: item.map { [$0] } ?? [],
            nutritionLabel: nil,
            calorieRange: CalorieRange(lower: 0, upper: 0),
            clarificationPrompts: []
        )
    }
}

/// Guards the writes that happen behind the user's back.
///
/// Catalogue resolution runs on a background task while the confirmation screen
/// stays live. Everything here is about that overlap: the user acting while a
/// lookup is still in flight must always win.
@MainActor
final class ResolutionRaceTests: XCTestCase {
    private func lifecycle(
        database: AppDatabase,
        search: Result<FoodSearchResult, FoodSearchClientError> = .failure(.notFound),
        analyzerItem: AnalyzerMealItem? = nil
    ) -> MealCaptureLifecycle {
        MealCaptureLifecycle(
            database: database,
            analyzer: StubAnalyzer(item: analyzerItem),
            barcodeLookup: UnavailableBarcodeLookup(),
            foodSearch: StubFoodSearch(result: search),
            imageDirectory: FileManager.default.temporaryDirectory
                .appendingPathComponent(UUID().uuidString)
        )
    }

    private func draft(calories: Double = 400) -> Meal {
        Meal(
            id: UUID(),
            consumedAt: Date(timeIntervalSince1970: 1_753_056_000),
            localDay: "2026-07-21",
            mode: .meal,
            state: .awaitingConfirmation,
            items: [
                MealItem(
                    id: UUID(),
                    name: "Chicken breast",
                    amount: 150,
                    unit: "g",
                    calories: calories,
                    proteinGrams: 30,
                    carbohydrateGrams: nil,
                    fatGrams: nil,
                    confidence: .medium,
                    nutritionProvenance: NutritionProvenance(sourceKind: .modelEstimated)
                )
            ],
            calorieRange: CalorieRange(lower: calories, upper: calories),
            imageRelativePath: nil,
            analysisSchemaVersion: 3,
            confirmedAt: nil
        )
    }

    /// The failure this guards against is silent and total: the meal the user
    /// just watched confirm disappears from today's total and from history,
    /// because every read filters on `state == confirmed`.
    func testADraftWriteCannotDowngradeAMealThatIsAlreadyConfirmed() throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        var meal = draft()
        try store.saveDraft(meal)

        meal.state = .confirmed
        meal.confirmedAt = Date(timeIntervalSince1970: 1_753_056_100)
        try store.saveConfirmed(meal)

        // A stale draft copy, exactly as a late resolution would hold it.
        var stale = meal
        stale.state = .awaitingConfirmation
        stale.confirmedAt = nil
        try store.saveDraft(stale)

        let stored = try XCTUnwrap(store.fetchMeal(id: meal.id))
        XCTAssertEqual(stored.state, .confirmed)
        XCTAssertNotNil(stored.confirmedAt)
    }

    func testResolutionDoesNotOverwriteACorrectionMadeWhileItRan() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let subject = lifecycle(database: database)
        let meal = draft()
        try store.saveDraft(meal)

        // The user corrects the row while the lookup is in flight.
        var corrected = meal
        corrected.items[0].name = "Chicken thigh"
        corrected.items[0].calories = 520
        try store.saveDraft(corrected)

        _ = await subject.resolvingCatalogueNutrition(meal)

        let stored = try XCTUnwrap(store.fetchMeal(id: meal.id))
        XCTAssertEqual(stored.items.first?.name, "Chicken thigh")
        XCTAssertEqual(stored.items.first?.calories, 520)
    }

    func testResolutionStillPersistsWhenNothingElseTouchedTheMeal() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let subject = lifecycle(database: database)
        let meal = draft()
        try store.saveDraft(meal)

        _ = await subject.resolvingCatalogueNutrition(meal)

        let stored = try XCTUnwrap(store.fetchMeal(id: meal.id))
        XCTAssertEqual(
            try XCTUnwrap(stored.items.first?.nutritionProvenance?.basisCalories),
            400.0 / 150.0,
            accuracy: 0.0001,
            "An untouched draft should still gain its proportional basis"
        )
    }
}

/// The escape hatch for a food no catalogue carries.
@MainActor
final class IngredientEstimateTests: XCTestCase {
    private func lifecycle(
        database: AppDatabase,
        analyzerItem: AnalyzerMealItem?
    ) -> MealCaptureLifecycle {
        MealCaptureLifecycle(
            database: database,
            analyzer: StubAnalyzer(item: analyzerItem),
            barcodeLookup: UnavailableBarcodeLookup(),
            foodSearch: StubFoodSearch(result: .failure(.notFound)),
            imageDirectory: FileManager.default.temporaryDirectory
                .appendingPathComponent(UUID().uuidString)
        )
    }

    private var estimate: AnalyzerMealItem {
        AnalyzerMealItem(
            name: "Grandma's casserole",
            amount: 1,
            unit: "bowl",
            calories: 480,
            proteinGrams: 22,
            carbohydrateGrams: 40,
            fatGrams: 24,
            confidence: .low
        )
    }

    func testEstimateKeepsTheReplacedItemIdentityAndIsHonestAboutItsSource() async throws {
        let database = try AppDatabase.inMemory()
        let subject = lifecycle(database: database, analyzerItem: estimate)
        let replacing = UUID()

        let item = try await subject.estimatedItem(named: "Grandma's casserole", replacing: replacing)

        XCTAssertEqual(item.id, replacing, "The estimate must land in the row it replaces")
        XCTAssertEqual(item.calories, 480)
        XCTAssertEqual(item.nutritionProvenance?.sourceKind, .modelEstimated)
    }

    /// An estimate is still a quantity the user can adjust.
    func testEstimateCarriesAProportionalBasis() async throws {
        let database = try AppDatabase.inMemory()
        let subject = lifecycle(database: database, analyzerItem: estimate)

        let item = try await subject.estimatedItem(named: "Grandma's casserole", replacing: UUID())

        XCTAssertEqual(try XCTUnwrap(item.nutritionProvenance?.basisCalories), 480, accuracy: 0.0001)
        XCTAssertEqual(try item.rescaled(toAmount: 2).calories, 960, accuracy: 0.0001)
    }

    func testAnEmptyNameIsRejectedBeforeCallingTheAnalyzer() async throws {
        let database = try AppDatabase.inMemory()
        let subject = lifecycle(database: database, analyzerItem: estimate)

        do {
            _ = try await subject.estimatedItem(named: "   ", replacing: UUID())
            XCTFail("An empty name should not reach the analyzer")
        } catch {
            XCTAssertEqual(error as? FoodNutritionError, .invalidName)
        }
    }

    func testAnAnalyzerThatReturnsNothingSurfacesAsAFailure() async throws {
        let database = try AppDatabase.inMemory()
        let subject = lifecycle(database: database, analyzerItem: nil)

        do {
            _ = try await subject.estimatedItem(named: "Something odd", replacing: UUID())
            XCTFail("An empty analyzer result should not produce an item")
        } catch {
            XCTAssertEqual(error as? AnalysisViewModelError, .missingAnalysis)
        }
    }
}

final class AmountStepperRuleTests: XCTestCase {
    func testStepsWithinRangeAreAllowed() {
        XCTAssertEqual(AmountStepper.stepped(from: 100, by: 10, maximum: 1_000), 110)
        XCTAssertEqual(AmountStepper.stepped(from: 100, by: -10, maximum: 1_000), 90)
    }

    func testAnIncrementPastTheCeilingIsRefused() {
        XCTAssertNil(AmountStepper.stepped(from: 99, by: 10, maximum: 100))
    }

    func testAStepToZeroOrBelowIsRefused() {
        XCTAssertNil(AmountStepper.stepped(from: 10, by: -10, maximum: 100))
        XCTAssertNil(AmountStepper.stepped(from: 5, by: -10, maximum: 100))
    }

    /// An amount above the ceiling must still be reducible, or the user is
    /// stuck with a value they cannot correct.
    func testAnAmountAboveTheCeilingCanStillBeDecremented() {
        XCTAssertEqual(AmountStepper.stepped(from: 150, by: -0.5, maximum: 100), 149.5)
        XCTAssertNil(AmountStepper.stepped(from: 150, by: 0.5, maximum: 100))
    }
}
