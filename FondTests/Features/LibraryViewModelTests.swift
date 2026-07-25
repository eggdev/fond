import Foundation
import XCTest
@testable import Fond

/// Library reads saved meals, the latest weigh-in, and unit preference, and
/// filters the shelf by the search box. Everything runs against a real
/// in-memory database through the real stores.
@MainActor
final class LibraryViewModelTests: XCTestCase {
    private let referenceDate = Date(timeIntervalSince1970: 1_784_000_000)

    private func makeModel(
        database: AppDatabase,
        healthDataAvailable: Bool = true
    ) -> LibraryViewModel {
        LibraryViewModel(
            recipeStore: RecipeStore(database: database),
            healthStore: HealthStore(database: database),
            settingsStore: SettingsStore(database: database),
            healthDataAvailable: healthDataAvailable
        )
    }

    @discardableResult
    private func saveRecipe(
        in database: AppDatabase,
        name: String,
        calories: Double = 400,
        itemCount: Int = 1
    ) throws -> Recipe {
        let recipe = Recipe(
            name: name,
            items: (0..<itemCount).map { index in
                RecipeItem(
                    name: "\(name) item \(index)",
                    amount: 1,
                    unit: "serving",
                    calories: calories / Double(itemCount)
                )
            }
        )
        try RecipeStore(database: database).save(recipe)
        return recipe
    }

    private func saveWeight(in database: AppDatabase, kilograms: Double) throws {
        try HealthStore(database: database).save(
            HealthObservation(
                id: UUID(),
                metric: .bodyMass,
                startAt: referenceDate,
                endAt: referenceDate,
                value: kilograms,
                canonicalUnit: HealthMetric.bodyMass.canonicalUnit,
                sourceBundle: HealthSource.appleHealthBundleIdentifier,
                localDay: "2026-07-13"
            )
        )
    }

    private func saveUnits(in database: AppDatabase, _ units: DisplayUnits) throws {
        try SettingsStore(database: database).set(
            GoalSettings(
                displayUnits: units,
                lossRatePoundsPerWeek: 1,
                fallbackProfile: nil,
                hasAcknowledgedAggressiveRate: false
            ),
            for: GoalSettings.settingsKey
        )
    }

    // MARK: - Loading

    func testLoadListsEverySavedMeal() async throws {
        let database = try AppDatabase.inMemory()
        try saveRecipe(in: database, name: "Overnight oats")
        try saveRecipe(in: database, name: "Chicken bowl")
        let model = makeModel(database: database)

        await model.load()

        XCTAssertEqual(Set(model.savedMeals.map(\.name)), ["Overnight oats", "Chicken bowl"])
        XCTAssertEqual(model.savedMealsShelf, .available(count: 2))
    }

    func testAnEmptyLibraryIsNotAnErrorState() async throws {
        let model = makeModel(database: try AppDatabase.inMemory())

        await model.load()

        XCTAssertTrue(model.savedMeals.isEmpty)
        XCTAssertEqual(model.savedMealsShelf, .available(count: 0))
        XCTAssertNil(model.errorMessage)
        XCTAssertNil(model.latestWeightDescription)
    }

    // MARK: - Search

    func testSearchNarrowsTheShelfWithoutLosingTheUnderlyingList() async throws {
        let database = try AppDatabase.inMemory()
        try saveRecipe(in: database, name: "Overnight oats")
        try saveRecipe(in: database, name: "Chicken bowl")
        let model = makeModel(database: database)
        await model.load()

        model.searchText = "oats"

        XCTAssertEqual(model.filteredSavedMeals.map(\.name), ["Overnight oats"])
        XCTAssertEqual(model.savedMeals.count, 2, "Searching must not discard the loaded list.")
    }

    func testSearchIgnoresCase() async throws {
        let database = try AppDatabase.inMemory()
        try saveRecipe(in: database, name: "Overnight Oats")
        let model = makeModel(database: database)
        await model.load()

        model.searchText = "OVERNIGHT"

        XCTAssertEqual(model.filteredSavedMeals.count, 1)
    }

    /// Someone typing "cafe" should find "Café latte" — accents are not a filter.
    func testSearchIgnoresDiacritics() async throws {
        let database = try AppDatabase.inMemory()
        try saveRecipe(in: database, name: "Café latte")
        let model = makeModel(database: database)
        await model.load()

        model.searchText = "cafe"

        XCTAssertEqual(model.filteredSavedMeals.count, 1)
    }

    func testWhitespaceOnlySearchShowsEverything() async throws {
        let database = try AppDatabase.inMemory()
        try saveRecipe(in: database, name: "Overnight oats")
        try saveRecipe(in: database, name: "Chicken bowl")
        let model = makeModel(database: database)
        await model.load()

        model.searchText = "   "

        XCTAssertEqual(model.filteredSavedMeals.count, 2, "Blank search must not empty the shelf.")
    }

    func testASearchMatchingNothingYieldsAnEmptyShelf() async throws {
        let database = try AppDatabase.inMemory()
        try saveRecipe(in: database, name: "Overnight oats")
        let model = makeModel(database: database)
        await model.load()

        model.searchText = "sushi"

        XCTAssertTrue(model.filteredSavedMeals.isEmpty)
        XCTAssertFalse(model.savedMeals.isEmpty)
    }

    // MARK: - Weight

    func testWeightRendersInPoundsForImperialUnits() async throws {
        let database = try AppDatabase.inMemory()
        try saveUnits(in: database, .imperial)
        try saveWeight(in: database, kilograms: 81)
        let model = makeModel(database: database)

        await model.load()

        let description = try XCTUnwrap(model.latestWeightDescription)
        XCTAssertTrue(description.hasSuffix("lb"), "Expected pounds, got \(description).")
        XCTAssertTrue(description.hasPrefix("178"), "Expected roughly 178.6 lb, got \(description).")
    }

    func testWeightRendersInKilogramsForMetricUnits() async throws {
        let database = try AppDatabase.inMemory()
        try saveUnits(in: database, .metric)
        try saveWeight(in: database, kilograms: 81)
        let model = makeModel(database: database)

        await model.load()

        let description = try XCTUnwrap(model.latestWeightDescription)
        XCTAssertTrue(description.hasSuffix("kg"), "Expected kilograms, got \(description).")
        XCTAssertTrue(description.hasPrefix("81"))
    }

    func testWeightIsAbsentBeforeAnyWeighIn() async throws {
        let database = try AppDatabase.inMemory()
        try saveUnits(in: database, .imperial)
        let model = makeModel(database: database)

        await model.load()

        XCTAssertNil(model.latestWeightDescription)
    }

    // MARK: - Integrations

    func testIntegrationLabelReflectsHealthAvailability() throws {
        let database = try AppDatabase.inMemory()

        XCTAssertEqual(makeModel(database: database, healthDataAvailable: true).healthAvailabilityLabel, "Apple Health")
        XCTAssertEqual(
            makeModel(database: database, healthDataAvailable: false).healthAvailabilityLabel,
            "Unavailable on this device"
        )
    }

    // MARK: - Deletion

    func testDeletingASavedMealRemovesItFromTheShelfAndTheDatabase() async throws {
        let database = try AppDatabase.inMemory()
        let doomed = try saveRecipe(in: database, name: "Overnight oats")
        try saveRecipe(in: database, name: "Chicken bowl")
        let model = makeModel(database: database)
        await model.load()

        await model.deleteSavedMeal(id: doomed.id)

        XCTAssertEqual(model.savedMeals.map(\.name), ["Chicken bowl"])
        XCTAssertNil(try RecipeStore(database: database).fetch(id: doomed.id), "The recipe survived in the database.")
        XCTAssertNil(model.errorMessage)
    }

    /// Deleting something already gone is a no-op, not a failure — the shelf can
    /// be stale if a meal was removed from another surface.
    func testDeletingAnAbsentMealLeavesTheShelfIntact() async throws {
        let database = try AppDatabase.inMemory()
        try saveRecipe(in: database, name: "Overnight oats")
        let model = makeModel(database: database)
        await model.load()

        await model.deleteSavedMeal(id: UUID())

        XCTAssertEqual(model.savedMeals.count, 1)
        XCTAssertNil(model.errorMessage)
    }
}
