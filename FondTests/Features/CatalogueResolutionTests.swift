import Foundation
import XCTest
@testable import Fond

private struct StubFoodSearch: FoodSearching {
    let result: Result<FoodSearchResult, FoodSearchClientError>

    func search(query: String, requestID: UUID) async throws -> FoodSearchResult {
        try result.get()
    }
}

/// Resolution is what turns a loose photo estimate into something a quantity
/// change can act on. It must improve items where a catalogue can speak, and
/// must never lose an item where it cannot.
@MainActor
final class CatalogueResolutionTests: XCTestCase {
    private func candidate(calories: Double = 209) -> FoodCandidate {
        FoodCandidate(
            name: "Chicken thigh, cooked",
            calories: calories,
            proteinGrams: 26,
            carbohydrateGrams: 0,
            fatGrams: 11,
            provider: .usdaFoodDataCentral,
            externalFoodID: "12345",
            retrievedAt: Date(timeIntervalSince1970: 1_753_056_000),
            nutrientBasis: .per100Grams,
            servingMassGrams: 100,
            servingVolumeMilliliters: nil,
            servingDescription: "100 g",
            attribution: "USDA FoodData Central",
            license: "Public domain",
            licenseURL: "https://fdc.nal.usda.gov"
        )
    }

    private func lifecycle(
        database: AppDatabase,
        search: Result<FoodSearchResult, FoodSearchClientError>
    ) -> MealCaptureLifecycle {
        MealCaptureLifecycle(
            database: database,
            analyzer: UnavailableMealAnalyzer(),
            barcodeLookup: UnavailableBarcodeLookup(),
            foodSearch: StubFoodSearch(result: search),
            imageDirectory: FileManager.default.temporaryDirectory
                .appendingPathComponent(UUID().uuidString)
        )
    }

    private func estimate(
        amount: Double,
        unit: String,
        calories: Double,
        provenance: NutritionProvenance? = NutritionProvenance(sourceKind: .modelEstimated)
    ) -> Meal {
        Meal(
            id: UUID(),
            consumedAt: Date(timeIntervalSince1970: 1_753_056_000),
            localDay: "2026-07-21",
            mode: .meal,
            state: .awaitingConfirmation,
            items: [
                MealItem(
                    id: UUID(),
                    name: "Chicken thigh",
                    amount: amount,
                    unit: unit,
                    calories: calories,
                    proteinGrams: 30,
                    carbohydrateGrams: nil,
                    fatGrams: nil,
                    confidence: .medium,
                    nutritionProvenance: provenance
                )
            ],
            calorieRange: CalorieRange(lower: calories, upper: calories),
            imageRelativePath: nil,
            analysisSchemaVersion: 3,
            confirmedAt: nil
        )
    }

    func testMatchedItemAdoptsCatalogueNutritionAtItsOwnAmount() async throws {
        let database = try AppDatabase.inMemory()
        let subject = lifecycle(
            database: database,
            search: .success(FoodSearchResult(query: "Chicken thigh", candidates: [candidate()]))
        )

        let resolved = await subject.resolvingCatalogueNutrition(estimate(
            amount: 150, unit: "g", calories: 400
        ))

        let item = try XCTUnwrap(resolved.items.first)
        XCTAssertEqual(item.calories, 313.5, accuracy: 0.0001)
        XCTAssertEqual(item.amount, 150, "The user's own amount must survive resolution")
        XCTAssertEqual(item.unit, "g")
        XCTAssertEqual(item.nutritionProvenance?.sourceKind, .catalogResolved)
        XCTAssertEqual(item.nutritionProvenance?.externalFoodID, "12345")
    }

    /// A slice cannot be weighed, so the catalogue has nothing to say. The
    /// estimate stands, but it still gains a basis so quantity edits work.
    func testUnconvertibleUnitKeepsTheEstimateAndGainsAProportionalBasis() async throws {
        let database = try AppDatabase.inMemory()
        let subject = lifecycle(
            database: database,
            search: .success(FoodSearchResult(query: "Chicken thigh", candidates: [candidate()]))
        )

        let resolved = await subject.resolvingCatalogueNutrition(estimate(
            amount: 2, unit: "slice", calories: 400
        ))

        let item = try XCTUnwrap(resolved.items.first)
        XCTAssertEqual(item.calories, 400, "The estimate must not be overwritten")
        XCTAssertEqual(item.nutritionProvenance?.sourceKind, .modelEstimated)
        XCTAssertEqual(try XCTUnwrap(item.nutritionProvenance?.basisCalories), 200, accuracy: 0.0001)
        XCTAssertEqual(try item.rescaled(toAmount: 3).calories, 600, accuracy: 0.0001)
    }

    func testSearchFailureLeavesTheEstimateIntactAndStillScalable() async throws {
        let database = try AppDatabase.inMemory()
        let subject = lifecycle(database: database, search: .failure(.serviceUnavailable(statusCode: 503)))

        let resolved = await subject.resolvingCatalogueNutrition(estimate(
            amount: 150, unit: "g", calories: 400
        ))

        let item = try XCTUnwrap(resolved.items.first)
        XCTAssertEqual(item.calories, 400)
        XCTAssertEqual(try item.rescaled(toAmount: 300).calories, 800, accuracy: 0.0001)
    }

    /// A label or barcode item already carries an authoritative basis. Looking
    /// it up again could only replace a precise figure with a generic one.
    func testItemThatAlreadyHasABasisIsLeftAlone() async throws {
        let database = try AppDatabase.inMemory()
        let subject = lifecycle(
            database: database,
            search: .success(FoodSearchResult(query: "Chicken thigh", candidates: [candidate()]))
        )
        let labelled = estimate(
            amount: 1,
            unit: "serving",
            calories: 160,
            provenance: NutritionProvenance(sourceKind: .labelObserved, basisCalories: 160)
        )

        let resolved = await subject.resolvingCatalogueNutrition(labelled)

        let item = try XCTUnwrap(resolved.items.first)
        XCTAssertEqual(item.calories, 160)
        XCTAssertEqual(item.nutritionProvenance?.sourceKind, .labelObserved)
    }

    func testConfirmedMealIsNotResolved() async throws {
        let database = try AppDatabase.inMemory()
        let subject = lifecycle(
            database: database,
            search: .success(FoodSearchResult(query: "Chicken thigh", candidates: [candidate()]))
        )
        var confirmed = estimate(amount: 150, unit: "g", calories: 400)
        confirmed.state = .confirmed

        let resolved = await subject.resolvingCatalogueNutrition(confirmed)

        XCTAssertEqual(resolved.items.first?.calories, 400)
    }

    /// Resolution must persist, or the enrichment vanishes the moment the
    /// screen reloads the draft.
    func testResolutionIsWrittenBackToTheDraft() async throws {
        let database = try AppDatabase.inMemory()
        let subject = lifecycle(
            database: database,
            search: .success(FoodSearchResult(query: "Chicken thigh", candidates: [candidate()]))
        )
        let meal = estimate(amount: 150, unit: "g", calories: 400)

        _ = await subject.resolvingCatalogueNutrition(meal)

        let stored = try XCTUnwrap(MealStore(database: database).fetchMeal(id: meal.id))
        XCTAssertEqual(try XCTUnwrap(stored.items.first).calories, 313.5, accuracy: 0.0001)
    }

    /// Search always returns its top hit. Adopting one whose name has nothing
    /// to do with the item would stamp an unrelated food's macros onto the row
    /// as `catalogResolved` and high confidence — worse than the estimate it
    /// replaced, and invisible in the UI.
    func testACandidateWhoseNameDoesNotMatchTheItemIsNotAdopted() async throws {
        let database = try AppDatabase.inMemory()
        let subject = lifecycle(
            database: database,
            search: .success(FoodSearchResult(query: "Soup", candidates: [candidate()]))
        )
        var meal = estimate(amount: 150, unit: "g", calories: 400)
        meal.items[0].name = "Soup"

        let resolved = await subject.resolvingCatalogueNutrition(meal)

        let item = try XCTUnwrap(resolved.items.first)
        XCTAssertEqual(item.calories, 400, "An unrelated top hit must not be adopted")
        XCTAssertEqual(item.nutritionProvenance?.sourceKind, .modelEstimated)
    }
}
