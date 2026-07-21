import Foundation

enum RestingEnergyEstimator {
    static func mifflinStJeor(profile: HealthProfile, asOf: Date) -> Double? {
        guard
            profile.heightMeters.isFinite,
            profile.heightMeters > 0,
            profile.weightKilograms.isFinite,
            profile.weightKilograms > 0,
            profile.birthDate <= asOf
        else {
            return nil
        }

        let sexAdjustment: Double
        switch profile.biologicalSex {
        case .female:
            sexAdjustment = -161
        case .male:
            sexAdjustment = 5
        case .notSet:
            return nil
        }

        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(secondsFromGMT: 0)!
        guard let age = calendar.dateComponents([.year], from: profile.birthDate, to: asOf).year else {
            return nil
        }

        let heightCentimeters = profile.heightMeters * 100
        return 10 * profile.weightKilograms
            + 6.25 * heightCentimeters
            - 5 * Double(age)
            + sexAdjustment
    }
}
