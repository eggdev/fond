import Foundation

/// Which part of the day a meal belongs to.
///
/// Used two ways: the capture flow asks the person directly, so the analyzer gets
/// the strongest available hint; the Today list derives it from the consumption
/// time, so every meal already in the database gets a slot badge without a
/// migration or a backfill.
///
/// Deriving means a late lunch reads as a snack. That is acceptable for a badge —
/// it groups the day visually and nothing downstream computes on it.
enum MealOccasion: String, CaseIterable, Identifiable, Sendable {
    case breakfast = "Breakfast"
    case lunch = "Lunch"
    case dinner = "Dinner"
    case snack = "Snack"

    var id: Self { self }

    /// The single letter the slot badge shows.
    var badgeLetter: String {
        switch self {
        case .breakfast: "B"
        case .lunch: "L"
        case .dinner: "D"
        case .snack: "S"
        }
    }

    /// Infers the occasion from when the meal was eaten.
    ///
    /// Anything outside the three meal windows — late night through early
    /// morning — falls to `snack` rather than being forced into the nearest meal.
    init(consumedAt date: Date, calendar: Calendar = .current) {
        switch calendar.component(.hour, from: date) {
        case 4...10: self = .breakfast
        case 11...15: self = .lunch
        case 16...21: self = .dinner
        default: self = .snack
        }
    }
}
