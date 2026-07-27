import XCTest
@testable import Fond

/// Unit conversion is the join between a free-text estimate and a catalogue
/// basis. Getting it wrong silently multiplies someone's calories.
final class FoodCandidateTests: XCTestCase {
    private func candidate(
        basis: FoodNutrientBasis = .per100Grams,
        servingMassGrams: Double? = 100,
        servingVolumeMilliliters: Double? = nil,
        servingDescription: String = "100 g",
        calories: Double = 209
    ) -> FoodCandidate {
        FoodCandidate(
            name: "Chicken thigh, cooked",
            calories: calories,
            proteinGrams: 26,
            carbohydrateGrams: 0,
            fatGrams: 11,
            provider: .usdaFoodDataCentral,
            externalFoodID: "12345",
            retrievedAt: Date(timeIntervalSince1970: 1_753_056_000),
            nutrientBasis: basis,
            servingMassGrams: servingMassGrams,
            servingVolumeMilliliters: servingVolumeMilliliters,
            servingDescription: servingDescription,
            attribution: "USDA FoodData Central",
            license: "Public domain",
            licenseURL: "https://fdc.nal.usda.gov"
        )
    }

    func testPerUnitBasisForGramsAgainstAPerHundredGramFood() throws {
        let perGram = try XCTUnwrap(candidate().basisPerUnit("g"))

        XCTAssertEqual(perGram.calories, 2.09, accuracy: 0.0001)
        XCTAssertEqual(try XCTUnwrap(perGram.proteinGrams), 0.26, accuracy: 0.0001)
    }

    func testOunceConvertsThroughItsGramWeight() throws {
        let perOunce = try XCTUnwrap(candidate().basisPerUnit("oz"))

        XCTAssertEqual(perOunce.calories, 209 * 28.349523125 / 100, accuracy: 0.0001)
    }

    /// A slice has no mass the catalogue knows about. Refusing is the point:
    /// the alternative is guessing what a slice weighs.
    func testCountableUnitCannotBeExpressedInAMassBasis() {
        XCTAssertNil(candidate().basisPerUnit("slice"))
    }

    func testCountableUnitResolvesAgainstAPerServingFood() throws {
        let perServing = try XCTUnwrap(
            candidate(basis: .perServing, servingDescription: "1 slice").basisPerUnit("slice")
        )

        XCTAssertEqual(perServing.calories, 209, accuracy: 0.0001)
    }

    /// A per-serving food whose serving description happens to spell a unit
    /// ("g") must still resolve as one serving. Parsing it as grams would leave
    /// the food with no usable portion and make it impossible to log.
    func testServingDescriptionWinsOverUnitParsingForAPerServingFood() throws {
        let awkward = candidate(
            basis: .perServing,
            servingMassGrams: nil,
            servingDescription: "g"
        )

        let perServing = try XCTUnwrap(awkward.basisPerUnit("g"))

        XCTAssertEqual(perServing.calories, 209, accuracy: 0.0001)
        XCTAssertEqual(awkward.portionOptions.map(\.unit), ["g"])
        XCTAssertNoThrow(try awkward.mealItem(name: "Odd food", amount: 2, unit: "g"))
    }

    func testVolumeUnitNeedsAVolumeDimension() {
        XCTAssertNil(candidate().basisPerUnit("ml"))
        XCTAssertNotNil(
            candidate(
                basis: .per100Milliliters,
                servingMassGrams: nil,
                servingVolumeMilliliters: 100
            ).basisPerUnit("ml")
        )
    }

    func testUnitMatchingIgnoresCaseAndSurroundingPunctuation() throws {
        XCTAssertNotNil(candidate().basisPerUnit(" G "))
        XCTAssertNotNil(candidate().basisPerUnit("Grams"))
    }

    func testItemBuiltAtAnAmountCarriesThePerUnitBasis() throws {
        let item = try candidate().mealItem(name: "Chicken thigh", amount: 150, unit: "g")

        XCTAssertEqual(item.amount, 150)
        XCTAssertEqual(item.unit, "g")
        XCTAssertEqual(item.calories, 313.5, accuracy: 0.0001)
        XCTAssertEqual(try XCTUnwrap(item.nutritionProvenance?.basisCalories), 2.09, accuracy: 0.0001)
        XCTAssertEqual(item.nutritionProvenance?.sourceKind, .catalogResolved)
        XCTAssertEqual(item.nutritionProvenance?.externalFoodID, "12345")
    }

    /// The whole point of storing a basis: the item a candidate produces
    /// rescales back to exactly what the catalogue would have said.
    func testItemFromCandidateRescalesConsistentlyWithTheCandidate() throws {
        let food = candidate()
        let item = try food.mealItem(name: "Chicken thigh", amount: 150, unit: "g")

        let rescaled = try item.rescaled(toAmount: 250)
        let direct = try food.mealItem(name: "Chicken thigh", amount: 250, unit: "g")

        XCTAssertEqual(rescaled.calories, direct.calories, accuracy: 0.0001)
    }

    func testBuildingAnItemInAnUnsupportedUnitFails() {
        XCTAssertThrowsError(
            try candidate().mealItem(name: "Pizza", amount: 2, unit: "slice")
        ) { error in
            XCTAssertEqual(error as? FoodNutritionError, .unscalableItem)
        }
    }

    func testEmptyNameIsRejectedAsANameProblem() {
        XCTAssertThrowsError(
            try candidate().mealItem(name: "   ", amount: 100, unit: "g")
        ) { error in
            XCTAssertEqual(error as? FoodNutritionError, .invalidName)
        }
    }

    /// The silent-doubling case. A "2 cookies" serving asked for a unit of
    /// "cookie" must not answer with a whole two-cookie serving, which would
    /// double every logged amount with no error anywhere.
    func testAnUnrecognisedUnitIsNotAssumedToBeOneServing() {
        let cookies = candidate(
            basis: .perServing,
            servingMassGrams: nil,
            servingDescription: "2 cookies",
            calories: 140
        )

        XCTAssertNil(cookies.basisPerUnit("cookie"))
        XCTAssertNil(cookies.basisPerUnit("slice"))
        XCTAssertNotNil(cookies.basisPerUnit("2 cookies"))
    }

    /// "8 oz milk" is fluid ounces; "8 oz chicken" is weight. A candidate
    /// carries only one dimension, so it settles which was meant.
    func testOunceResolvesAgainstWhicheverDimensionTheCandidateHas() throws {
        let solid = try XCTUnwrap(candidate().basisPerUnit("oz"))
        XCTAssertEqual(solid.calories, 209 * 28.349523125 / 100, accuracy: 0.0001)

        let drink = candidate(
            basis: .per100Milliliters,
            servingMassGrams: nil,
            servingVolumeMilliliters: 100,
            servingDescription: "100 ml"
        )
        let fluid = try XCTUnwrap(drink.basisPerUnit("oz"))
        XCTAssertEqual(fluid.calories, 209 * 29.5735295625 / 100, accuracy: 0.0001)
    }

    func testAZeroOrNegativeAmountNeverProducesACatalogueItem() throws {
        let perUnit = try XCTUnwrap(candidate().basisPerUnit("g"))
        let item = MealItem(
            id: UUID(),
            name: "Chicken",
            amount: 0,
            unit: "g",
            calories: 100,
            proteinGrams: nil,
            carbohydrateGrams: nil,
            fatGrams: nil,
            confidence: .medium,
            nutritionProvenance: NutritionProvenance(sourceKind: .modelEstimated)
        )

        let unchanged = item.adoptingCatalogueNutrition(perUnit, from: candidate())

        XCTAssertEqual(unchanged.calories, 100)
        XCTAssertEqual(unchanged.nutritionProvenance?.sourceKind, .modelEstimated)
    }

    func testPortionOptionsOnlyOfferUnitsTheBasisSupports() {
        let grams = candidate().portionOptions
        XCTAssertEqual(grams.map(\.unit), ["g"])

        let drink = candidate(
            basis: .per100Milliliters,
            servingMassGrams: nil,
            servingVolumeMilliliters: 100,
            servingDescription: "100 ml"
        ).portionOptions
        XCTAssertEqual(drink.map(\.unit), ["ml"])
    }
}
