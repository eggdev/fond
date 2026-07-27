import XCTest
@testable import Fond

/// The control a unit gets is a product decision, not a formatting one: a
/// quarter cup nudged by "one" lands on 1.25, which is not a portion anyone
/// meant. These pin which units are stepped and which are fractioned.
final class FoodAmountStyleTests: XCTestCase {
    func testWeighedUnitsAreStepped() {
        for unit in ["g", "grams", "ml", "kg", "oz", "lb"] {
            guard case .bulk = FoodAmountStyle(unit: unit) else {
                return XCTFail("\(unit) should be stepped, not fractioned")
            }
        }
    }

    func testFineGrainedUnitsStepInTensAndCoarseOnesInOnes() {
        XCTAssertEqual(FoodAmountStyle(unit: "g"), .bulk(step: 10))
        XCTAssertEqual(FoodAmountStyle(unit: "ml"), .bulk(step: 10))
        XCTAssertEqual(FoodAmountStyle(unit: "oz"), .bulk(step: 1))
    }

    /// The regression. A cup is dimensionally a volume, which is what made the
    /// old heuristic step it by a whole one from a quarter.
    func testCookingMeasuresAreFractionedDespiteBeingVolumes() {
        for unit in ["cup", "cups", "tbsp", "tablespoon", "tsp", "teaspoons"] {
            XCTAssertEqual(
                FoodAmountStyle(unit: unit),
                .household,
                "\(unit) is scooped, not poured by the millilitre"
            )
        }
    }

    func testCountableUnitsAreFractioned() {
        for unit in ["slice", "piece", "large", "serving", "bowl", ""] {
            XCTAssertEqual(FoodAmountStyle(unit: unit), .household)
        }
    }

    func testStyleIgnoresCaseAndPadding() {
        XCTAssertEqual(FoodAmountStyle(unit: "  Cup "), .household)
        XCTAssertEqual(FoodAmountStyle(unit: " G "), .bulk(step: 10))
    }
}

final class FoodFractionTests: XCTestCase {
    /// An analyzer estimate has to seat on the picker without moving the number
    /// the user was already shown.
    func testCommonEstimatesSeatExactly() {
        XCTAssertEqual(FoodFraction.nearest(to: 0.25), .quarter)
        XCTAssertEqual(FoodFraction.nearest(to: 0.5), .half)
        XCTAssertEqual(FoodFraction.nearest(to: 0.75), .threeQuarters)
        XCTAssertEqual(FoodFraction.nearest(to: 0), .none)
    }

    /// The reason for culinary fractions over an 0.05 grid: a third has to be
    /// representable, and a grid of twentieths cannot do it.
    func testAThirdIsRepresentable() {
        XCTAssertEqual(FoodFraction.nearest(to: 1.0 / 3.0), .third)
        XCTAssertEqual(FoodFraction.nearest(to: 2.0 / 3.0), .twoThirds)
        XCTAssertEqual(FoodFraction.third.value, 1.0 / 3.0, accuracy: 0.0000001)
    }

    func testOddValuesSnapToTheNearestSensibleFraction() {
        XCTAssertEqual(FoodFraction.nearest(to: 0.3), .third)
        XCTAssertEqual(FoodFraction.nearest(to: 0.48), .half)
        XCTAssertEqual(FoodFraction.nearest(to: 0.9), .sevenEighths)
    }

    func testNonFiniteInputDoesNotCrashOrGuess() {
        XCTAssertEqual(FoodFraction.nearest(to: .nan), .none)
        XCTAssertEqual(FoodFraction.nearest(to: .infinity), .none)
    }

    func testEveryFractionHasADistinctLabelAndToken() {
        let labels = Set(FoodFraction.allCases.map(\.label))
        let tokens = Set(FoodFraction.allCases.map(\.token))
        XCTAssertEqual(labels.count, FoodFraction.allCases.count)
        XCTAssertEqual(tokens.count, FoodFraction.allCases.count)
    }

    /// Whole plus fraction has to round-trip, or the picker would drift every
    /// time it re-seated itself from the stored amount.
    func testWholePlusFractionRoundTrips() {
        for whole in 0...4 {
            for fraction in FoodFraction.allCases {
                let amount = Double(whole) + fraction.value
                XCTAssertEqual(Int(amount.rounded(.down)), whole)
                XCTAssertEqual(
                    FoodFraction.nearest(to: amount - Double(whole)),
                    fraction,
                    "\(whole) + \(fraction.token) did not survive a round trip"
                )
            }
        }
    }
}
