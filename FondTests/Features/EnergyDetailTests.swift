import Foundation
import XCTest
@testable import Fond

/// The energy detail series and its scrub behaviour.
///
/// The series is derived from the same meals the hero counts, so the important
/// property is that the two can never disagree — a chart that explains a number
/// while contradicting it is worse than no chart.
@MainActor
final class EnergyDetailTests: XCTestCase {
    private func meal(name: String, calories: Double, hour: Int) -> Meal {
        var components = DateComponents()
        components.year = 2026
        components.month = 7
        components.day = 24
        components.hour = hour
        let date = Calendar.current.date(from: components)!
        return Meal(
            id: UUID(),
            consumedAt: date,
            localDay: "2026-07-24",
            mode: .manual,
            state: .confirmed,
            items: [
                MealItem(
                    id: UUID(),
                    name: name,
                    amount: 1,
                    unit: "serving",
                    calories: calories,
                    confidence: .high
                )
            ]
        )
    }

    private func view(_ meals: [Meal], target: Double? = 2_500) -> EnergyDetailView {
        EnergyDetailView(meals: meals, target: target, localDay: "2026-07-24")
    }

    // MARK: - Series

    /// The endpoint has to equal the day total by construction, not coincidence.
    func testSeriesEndpointEqualsTheDayTotal() {
        let meals = [
            meal(name: "Breakfast", calories: 400, hour: 8),
            meal(name: "Lunch", calories: 650, hour: 12),
            meal(name: "Dinner", calories: 800, hour: 19)
        ]

        let series = view(meals).series

        XCTAssertEqual(series.last?.value, 1_850)
        XCTAssertEqual(series.last?.value, meals.reduce(0) { $0 + $1.confirmedCalories })
    }

    func testSeriesAccumulatesInChronologicalOrder() {
        let meals = [
            meal(name: "Dinner", calories: 800, hour: 19),
            meal(name: "Breakfast", calories: 400, hour: 8),
            meal(name: "Lunch", calories: 650, hour: 12)
        ]

        let values = view(meals).series.map(\.value)

        XCTAssertEqual(values, [0, 400, 1_050, 1_850], "The series must accumulate by time, not insertion order.")
    }

    /// The series opens at zero so the curve starts from an empty day rather than
    /// jumping to the first meal's total.
    func testSeriesStartsFromAnEmptyDay() {
        let series = view([meal(name: "Lunch", calories: 650, hour: 12)]).series

        XCTAssertEqual(series.first?.value, 0)
        XCTAssertEqual(series.count, 2)
    }

    func testADayWithNoMealsProducesNoSeries() {
        XCTAssertTrue(view([]).series.isEmpty, "An empty day must not render a flat zero line.")
    }

    /// One entry is the degenerate case for an area fill — it must still produce
    /// a drawable two-point series rather than a zero-width shape.
    func testASingleMealStillProducesADrawableSeries() {
        let series = view([meal(name: "Lunch", calories: 650, hour: 12)]).series

        XCTAssertEqual(series.count, 2)
        XCTAssertEqual(series.map(\.value), [0, 650])
    }

    func testSeriesIdentifiersAreUniqueAndOrdered() {
        let meals = (0..<5).map { meal(name: "Meal \($0)", calories: 100, hour: 8 + $0) }

        let identifiers = view(meals).series.map(\.id)

        XCTAssertEqual(identifiers, Array(0...5))
        XCTAssertEqual(Set(identifiers).count, identifiers.count)
    }

    func testSeriesHandlesMealsWithNoCaloriesWithoutBreakingTheRunningTotal() {
        let meals = [
            meal(name: "Water", calories: 0, hour: 9),
            meal(name: "Lunch", calories: 650, hour: 12)
        ]

        XCTAssertEqual(view(meals).series.map(\.value), [0, 0, 650])
    }
}
