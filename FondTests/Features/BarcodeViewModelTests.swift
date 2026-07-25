import Foundation
import XCTest
@testable import Fond

@MainActor
final class BarcodeViewModelTests: XCTestCase {
    func testServingQuantityScalesPerServingAndPerHundredGramNutrition() throws {
        let serving = candidate(
            calories: 160,
            protein: 5,
            carbohydrate: 27,
            fat: 3,
            basis: .perServing,
            mass: 40
        )
        let servingTotals = try serving.scaledNutrition(quantity: 2.5)
        XCTAssertEqual(servingTotals.consumedMassGrams, 100)
        XCTAssertEqual(servingTotals.calories, 400)
        XCTAssertEqual(servingTotals.proteinGrams, 12.5)
        XCTAssertEqual(servingTotals.carbohydrateGrams, 67.5)
        XCTAssertEqual(servingTotals.fatGrams, 7.5)

        let perHundred = candidate(
            calories: 250,
            protein: 10,
            carbohydrate: nil,
            fat: 8,
            basis: .per100Grams,
            mass: 100
        )
        let hundredGramTotals = try perHundred.scaledNutrition(quantity: 0.75)
        XCTAssertEqual(hundredGramTotals.consumedMassGrams, 75)
        XCTAssertEqual(hundredGramTotals.calories, 187.5)
        XCTAssertEqual(hundredGramTotals.proteinGrams, 7.5)
        XCTAssertNil(hundredGramTotals.carbohydrateGrams)
        XCTAssertEqual(hundredGramTotals.fatGrams, 6)
    }

    func testVolumeServingScalesWithoutInventingMass() throws {
        let volumeServing = candidate(
            calories: 140,
            protein: 8,
            carbohydrate: 20,
            fat: 2,
            basis: .perServing,
            mass: nil,
            volume: 330,
            servingDescription: "1 bottle (330 ml)"
        )
        let volumeTotals = try volumeServing.scaledNutrition(quantity: 1.5)
        XCTAssertNil(volumeTotals.consumedMassGrams)
        XCTAssertEqual(volumeTotals.consumedVolumeMilliliters, 495)
        XCTAssertEqual(volumeTotals.calories, 210)

    }

    func testLookupAloneAndCancellationPersistNothing() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let lookup = BarcodeLookupStub(result: BarcodeLookupResult(
            barcode: GTIN("036000291452")!,
            candidates: [candidate()]
        ))
        let model = makeModel(database: database, lookup: lookup)

        model.manualBarcode = "036000291452"
        await model.lookupManualBarcode()

        XCTAssertEqual(model.phase, .confirmation)
        XCTAssertEqual(model.selectedCandidate?.name, "Catalog oats")
        XCTAssertEqual(try store.historySnapshot().days.flatMap(\.meals).count, 0)
    }

    func testConfirmationSavesExactlyOneMealWithCatalogProvenance() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let retrievedAt = Date(timeIntervalSince1970: 1_721_836_245)
        let catalogCandidate = candidate(retrievedAt: retrievedAt)
        let lookup = BarcodeLookupStub(result: BarcodeLookupResult(
            barcode: GTIN("036000291452")!,
            candidates: [catalogCandidate]
        ))
        let now = Date(timeIntervalSince1970: 1_721_840_000)
        let model = makeModel(
            database: database,
            lookup: lookup,
            now: { now },
            localDayAtSave: { _ in "2026-07-24" }
        )

        model.manualBarcode = "036000291452"
        await model.lookupManualBarcode()
        model.editedName = "Oats with berries"
        model.servingQuantity = 2.5
        let meal = try model.confirm()

        XCTAssertEqual(model.phase, .saved)
        XCTAssertEqual(meal.state, .confirmed)
        XCTAssertEqual(meal.localDay, "2026-07-24")
        XCTAssertEqual(meal.items.count, 1)
        let item = try XCTUnwrap(meal.items.first)
        XCTAssertEqual(item.name, "Oats with berries")
        XCTAssertEqual(item.amount, 2.5)
        XCTAssertEqual(item.unit, "1 packet (40 g)")
        XCTAssertEqual(item.calories, 400)
        XCTAssertEqual(item.proteinGrams, 12.5)
        XCTAssertEqual(item.carbohydrateGrams, 67.5)
        XCTAssertEqual(item.fatGrams, 7.5)
        XCTAssertEqual(item.nutritionProvenance, NutritionProvenance(
            sourceKind: .catalogResolved,
            provider: "open_food_facts",
            externalFoodID: "off-42",
            retrievedAt: retrievedAt,
            nutrientBasis: "per_serving",
            servingMassGrams: 40,
            servingVolumeMilliliters: nil,
            attribution: "Open Food Facts contributors",
            license: "Open Database License (ODbL) v1.0",
            licenseURL: "https://opendatacommons.org/licenses/odbl/1-0/",
            correctionFields: [.amount, .name],
            basisCalories: 160,
            basisProteinGrams: 5,
            basisCarbohydrateGrams: 27,
            basisFatGrams: 3
        ))
        XCTAssertEqual(try store.fetchMeal(id: meal.id), meal)
        XCTAssertEqual(try store.historySnapshot().days.flatMap(\.meals).count, 1)
    }

    func testInvalidManualBarcodeDoesNotCallLookupAndShowsRecovery() async throws {
        let database = try AppDatabase.inMemory()
        let lookup = BarcodeLookupStub(result: BarcodeLookupResult(
            barcode: GTIN("036000291452")!,
            candidates: [candidate()]
        ))
        let model = makeModel(database: database, lookup: lookup)

        model.manualBarcode = "036000291453"
        await model.lookupManualBarcode()

        let callCount = await lookup.recordedCallCount()
        XCTAssertEqual(callCount, 0)
        XCTAssertEqual(model.phase, .entry)
        XCTAssertEqual(model.error, .invalidBarcode)
        XCTAssertEqual(
            model.errorMessage,
            "Enter a valid 8, 12, 13, or 14 digit barcode, including its check digit."
        )
    }

    func testUnavailableCameraKeepsManualBarcodeRecoveryAvailable() throws {
        let database = try AppDatabase.inMemory()
        let model = makeModel(
            database: database,
            lookup: BarcodeLookupStub(error: .configurationUnavailable)
        )

        model.reportCameraUnavailable()

        XCTAssertEqual(model.phase, .entry)
        XCTAssertEqual(model.error, .cameraUnavailable)
        XCTAssertEqual(
            model.errorMessage,
            "The camera scanner is unavailable. Enter the barcode digits below instead."
        )
        XCTAssertFalse(model.canRetry)
    }

    func testNotFoundNetworkAuthenticationAndMalformedResponseRemainRecoverable() async throws {
        let database = try AppDatabase.inMemory()
        let cases: [(BarcodeClientError, BarcodeViewModelError)] = [
            (.notFound, .notFound),
            (.network(code: .notConnectedToInternet), .network),
            (.authentication, .authentication),
            (.invalidResponse, .malformedResponse),
            (.configurationUnavailable, .serviceUnavailable),
        ]

        for (clientError, expected) in cases {
            let model = makeModel(
                database: database,
                lookup: BarcodeLookupStub(error: clientError)
            )
            await model.lookup(scannedBarcode: "036000291452")
            XCTAssertEqual(model.phase, .entry)
            XCTAssertEqual(model.error, expected)
            XCTAssertTrue(model.canRetry)
        }
    }

    private func makeModel(
        database: AppDatabase,
        lookup: any BarcodeLookingUp,
        now: @escaping @Sendable () -> Date = { .now },
        localDayAtSave: @escaping @Sendable (Date) -> String = { LocalDay.identifier(for: $0) }
    ) -> BarcodeViewModel {
        let directory = FileManager.default.temporaryDirectory.appending(
            path: UUID().uuidString,
            directoryHint: .isDirectory
        )
        let lifecycle = MealCaptureLifecycle(
            database: database,
            analyzer: UnavailableMealAnalyzer(),
            barcodeLookup: lookup,
            imageDirectory: directory
        )
        return lifecycle.makeBarcodeViewModel(
            now: now,
            localDayAtSave: localDayAtSave
        )
    }

    private func candidate(
        calories: Double = 160,
        protein: Double? = 5,
        carbohydrate: Double? = 27,
        fat: Double? = 3,
        basis: FoodNutrientBasis = .perServing,
        mass: Double? = 40,
        volume: Double? = nil,
        servingDescription: String = "1 packet (40 g)",
        retrievedAt: Date = Date(timeIntervalSince1970: 1_721_836_245)
    ) -> FoodCandidate {
        FoodCandidate(
            name: "Catalog oats",
            calories: calories,
            proteinGrams: protein,
            carbohydrateGrams: carbohydrate,
            fatGrams: fat,
            provider: .openFoodFacts,
            externalFoodID: "off-42",
            retrievedAt: retrievedAt,
            nutrientBasis: basis,
            servingMassGrams: mass,
            servingVolumeMilliliters: volume,
            servingDescription: servingDescription,
            attribution: "Open Food Facts contributors",
            license: "Open Database License (ODbL) v1.0",
            licenseURL: "https://opendatacommons.org/licenses/odbl/1-0/",
        )
    }
}

private actor BarcodeLookupStub: BarcodeLookingUp {
    private let result: BarcodeLookupResult?
    private let error: BarcodeClientError?
    private(set) var callCount = 0

    init(result: BarcodeLookupResult) {
        self.result = result
        error = nil
    }

    init(error: BarcodeClientError) {
        result = nil
        self.error = error
    }

    func lookup(barcode: String, requestID: UUID) async throws -> BarcodeLookupResult {
        callCount += 1
        if let error { throw error }
        return result!
    }

    func recordedCallCount() -> Int { callCount }
}
