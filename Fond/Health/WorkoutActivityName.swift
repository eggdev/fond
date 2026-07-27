import HealthKit

extension HKWorkoutActivityType {
    /// A human-readable name for Today's recorded-workout card.
    ///
    /// HealthKit defines around eighty activity types. Only the ones a person is
    /// plausibly logging get a hand-written name; the rest fall back to "Workout"
    /// rather than to a raw enum value, because an unnamed session still reads
    /// fine on the card and a numeric code does not.
    var fondDisplayName: String {
        switch self {
        case .running: "Run"
        case .walking: "Walk"
        case .hiking: "Hike"
        case .cycling: "Cycle"
        case .swimming: "Swim"
        case .rowing: "Row"
        case .elliptical: "Elliptical"
        case .stairClimbing, .stairs: "Stairs"
        case .traditionalStrengthTraining: "Strength training"
        case .functionalStrengthTraining: "Functional strength"
        case .coreTraining: "Core training"
        case .highIntensityIntervalTraining: "HIIT"
        case .yoga: "Yoga"
        case .pilates: "Pilates"
        case .flexibility, .cooldown: "Mobility"
        case .mindAndBody: "Mind and body"
        case .dance, .cardioDance: "Dance"
        case .boxing, .kickboxing: "Boxing"
        case .martialArts: "Martial arts"
        case .climbing: "Climbing"
        case .soccer: "Soccer"
        case .basketball: "Basketball"
        case .tennis: "Tennis"
        case .golf: "Golf"
        case .skatingSports: "Skating"
        case .snowSports, .downhillSkiing, .snowboarding, .crossCountrySkiing: "Snow sports"
        case .surfingSports: "Surfing"
        case .paddleSports: "Paddling"
        case .crossTraining: "Cross training"
        case .mixedCardio: "Cardio"
        case .preparationAndRecovery: "Recovery"
        default: "Workout"
        }
    }
}
