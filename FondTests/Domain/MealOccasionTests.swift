import Foundation
import XCTest
@testable import Fond

/// The Today list derives an entry's slot from when it was eaten, so every meal
/// already in the database gets a badge without a migration. These pin the
/// windows and, more importantly, the boundaries between them.
final class MealOccasionTests: XCTestCase {
    private let calendar = Calendar(identifier: .gregorian)

    private func occasion(atHour hour: Int) -> MealOccasion {
        var components = DateComponents()
        components.year = 2026
        components.month = 7
        components.day = 24
        components.hour = hour
        components.minute = 30
        let date = calendar.date(from: components)!
        return MealOccasion(consumedAt: date, calendar: calendar)
    }

    func testEachWindowMapsToItsOccasion() {
        XCTAssertEqual(occasion(atHour: 7), .breakfast)
        XCTAssertEqual(occasion(atHour: 12), .lunch)
        XCTAssertEqual(occasion(atHour: 19), .dinner)
        XCTAssertEqual(occasion(atHour: 23), .snack)
    }

    /// Off-by-one at a window edge silently mislabels a whole hour of meals.
    func testWindowBoundariesFallOnTheExpectedSide() {
        XCTAssertEqual(occasion(atHour: 4), .breakfast, "Breakfast should open at 4am.")
        XCTAssertEqual(occasion(atHour: 10), .breakfast, "10am is still breakfast.")
        XCTAssertEqual(occasion(atHour: 11), .lunch, "Lunch should open at 11am.")
        XCTAssertEqual(occasion(atHour: 15), .lunch, "3pm is still lunch.")
        XCTAssertEqual(occasion(atHour: 16), .dinner, "Dinner should open at 4pm.")
        XCTAssertEqual(occasion(atHour: 21), .dinner, "9pm is still dinner.")
        XCTAssertEqual(occasion(atHour: 22), .snack, "10pm falls to snack.")
    }

    /// Late night and pre-dawn are the gap between windows. They fall to snack
    /// rather than being forced into the nearest meal.
    func testOvernightHoursFallToSnack() {
        for hour in [22, 23, 0, 1, 2, 3] {
            XCTAssertEqual(occasion(atHour: hour), .snack, "\(hour):30 should be a snack.")
        }
    }

    func testEveryHourOfTheDayResolves() {
        for hour in 0..<24 {
            XCTAssertTrue(
                MealOccasion.allCases.contains(occasion(atHour: hour)),
                "Hour \(hour) produced no occasion."
            )
        }
    }

    func testBadgeLettersAreDistinctAndSingleCharacter() {
        let letters = MealOccasion.allCases.map(\.badgeLetter)

        XCTAssertEqual(Set(letters).count, MealOccasion.allCases.count, "Two occasions share a badge letter.")
        for letter in letters {
            XCTAssertEqual(letter.count, 1, "\(letter) does not fit the badge.")
        }
    }

    func testBadgeLettersMatchTheDesign() {
        XCTAssertEqual(MealOccasion.breakfast.badgeLetter, "B")
        XCTAssertEqual(MealOccasion.lunch.badgeLetter, "L")
        XCTAssertEqual(MealOccasion.dinner.badgeLetter, "D")
        XCTAssertEqual(MealOccasion.snack.badgeLetter, "S")
    }

    /// The capture flow persists the occasion by raw value as analyzer evidence,
    /// so renaming a case would change what the analyzer is told.
    func testRawValuesAreStable() {
        XCTAssertEqual(MealOccasion.breakfast.rawValue, "Breakfast")
        XCTAssertEqual(MealOccasion.lunch.rawValue, "Lunch")
        XCTAssertEqual(MealOccasion.dinner.rawValue, "Dinner")
        XCTAssertEqual(MealOccasion.snack.rawValue, "Snack")
    }
}
