import XCTest
@testable import Fond

/// The rescaling contract: quantity is the only number a person changes, so it
/// must be exact, reversible, and impossible to corrupt with a bad value.
final class MealItemRescalingTests: XCTestCase {
    private func item(
        amount: Double,
        unit: String = "g",
        calories: Double,
        protein: Double? = nil,
        basis: (calories: Double, protein: Double?)? = nil
    ) -> MealItem {
        MealItem(
            id: UUID(),
            name: "Chicken thigh",
            amount: amount,
            unit: unit,
            calories: calories,
            proteinGrams: protein,
            carbohydrateGrams: nil,
            fatGrams: nil,
            confidence: .high,
            nutritionProvenance: basis.map {
                NutritionProvenance(
                    sourceKind: .catalogResolved,
                    basisCalories: $0.calories,
                    basisProteinGrams: $0.protein
                )
            } ?? NutritionProvenance(sourceKind: .modelEstimated)
        )
    }

    func testBasisDrivenRescaleUsesTheSourceFigures() throws {
        let original = item(amount: 150, calories: 247.5, protein: 39, basis: (1.65, 0.26))

        let scaled = try original.rescaled(toAmount: 200)

        XCTAssertEqual(scaled.amount, 200)
        XCTAssertEqual(scaled.calories, 330, accuracy: 0.0001)
        XCTAssertEqual(try XCTUnwrap(scaled.proteinGrams), 52, accuracy: 0.0001)
    }

    /// The reason a basis is stored at all. Scaling from the displayed values
    /// would compound rounding and never land back on the original.
    func testRescalingThereAndBackRestoresTheOriginalExactly() throws {
        let original = item(amount: 150, calories: 247.5, protein: 39, basis: (1.65, 0.26))

        let roundTripped = try original.rescaled(toAmount: 200).rescaled(toAmount: 150)

        XCTAssertEqual(roundTripped.calories, original.calories, accuracy: 0.0000001)
        XCTAssertEqual(
            try XCTUnwrap(roundTripped.proteinGrams),
            try XCTUnwrap(original.proteinGrams),
            accuracy: 0.0000001
        )
    }

    func testItemWithoutABasisScalesProportionallyFromItsOwnAmount() throws {
        let original = item(amount: 150, calories: 250, protein: 30)

        let scaled = try original.rescaled(toAmount: 300)

        XCTAssertEqual(scaled.calories, 500, accuracy: 0.0001)
        XCTAssertEqual(try XCTUnwrap(scaled.proteinGrams), 60, accuracy: 0.0001)
    }

    func testUnknownMacrosStayUnknownAfterRescaling() throws {
        let original = item(amount: 100, calories: 200, protein: nil, basis: (2, nil))

        let scaled = try original.rescaled(toAmount: 250)

        XCTAssertEqual(scaled.calories, 500, accuracy: 0.0001)
        XCTAssertNil(scaled.proteinGrams)
    }

    func testRejectedAmountsLeaveTheItemAlone() {
        let original = item(amount: 150, calories: 250, basis: (1.65, nil))

        for bad in [0, -50, Double.nan, Double.infinity] {
            XCTAssertThrowsError(try original.rescaled(toAmount: bad)) { error in
                XCTAssertEqual(error as? FoodNutritionError, .invalidQuantity)
            }
        }
    }

    /// No basis and no positive amount means there is nothing to scale from.
    /// Reporting that beats inventing a number.
    func testItemWithNeitherBasisNorAmountCannotBeScaled() {
        let original = item(amount: 0, calories: 250)

        XCTAssertThrowsError(try original.rescaled(toAmount: 100)) { error in
            XCTAssertEqual(error as? FoodNutritionError, .unscalableItem)
        }
    }

    func testRescalingRecordsAnAmountCorrection() throws {
        let original = item(amount: 150, calories: 247.5, basis: (1.65, nil))

        let scaled = try original.rescaled(toAmount: 200)

        XCTAssertEqual(scaled.nutritionProvenance?.correctionFields, [.amount])
    }

    /// Provenance survives rescaling: a figure that came from USDA is still
    /// from USDA after the portion changes.
    func testRescalingKeepsTheSourceAndItsBasis() throws {
        let original = item(amount: 150, calories: 247.5, basis: (1.65, 0.26))

        let scaled = try original.rescaled(toAmount: 200)

        XCTAssertEqual(scaled.nutritionProvenance?.sourceKind, .catalogResolved)
        XCTAssertEqual(scaled.nutritionProvenance?.basisCalories, 1.65)
    }
}
