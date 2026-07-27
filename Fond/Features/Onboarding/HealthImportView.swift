import SwiftUI

struct HealthImportView: View {
    let model: OnboardingViewModel

    private var missingMetrics: Set<HealthMetric> {
        guard case let .partial(missing) = model.healthAvailability else { return [] }
        return missing
    }

    var body: some View {
        FondScaffold(chapter: "03 · WHAT FOND FOUND") {
            VStack(alignment: .leading, spacing: 18) {
                Text(title)
                    .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                Text(explanation)
                    .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)

                if !missingMetrics.isEmpty {
                    VStack(alignment: .leading, spacing: 9) {
                        Text("Still needed")
                            .font(.caption.weight(.semibold))
                            .tracking(1.1)
                            .foregroundStyle(FondColor.State.optimal)
                        ForEach(missingMetrics.sorted(by: { $0.rawValue < $1.rawValue }), id: \.self) { metric in
                            Label(metric.readableName, systemImage: "minus")
                                .font(.callout)
                                .foregroundStyle(FondColor.textSecondary)
                        }
                    }
                    .padding(.top, 8)
                }
            }
        } action: {
            Button(actionLabel) {
                do {
                    try model.continueFromHealthImport()
                } catch {
                    // The model remains on this persisted step, so retrying is safe.
                }
            }
            .primaryActionStyle()
        }
    }

    private var title: String {
        switch model.healthAvailability {
        case .available, .partial:
            "Your Health picture is ready."
        case .unavailable, .unknown, .importing:
            "We’ll start with a few details."
        }
    }

    private var explanation: String {
        switch model.healthAvailability {
        case .available:
            "Fond found enough recent information to build a thoughtful first target. Review the personal details it will use next."
        case let .partial(missing):
            "Fond imported what Apple Health could share. You can fill the \(missing.count == 1 ? "gap" : "gaps") now, and Fond will keep learning from future data."
        case .unavailable:
            "No Health data was readable. That may mean access was declined, the data isn’t present, or the device doesn’t support it. Fond won’t guess which."
        case .unknown, .importing:
            "Fond is checking only the Health data it can actually read."
        }
    }

    private var actionLabel: String {
        switch model.healthAvailability {
        case .available, .partial:
            "Review details"
        case .unavailable, .unknown, .importing:
            "Enter details"
        }
    }
}

private extension HealthMetric {
    var readableName: String {
        switch self {
        case .bodyMass: "Weight"
        case .bodyFatPercentage: "Body fat"
        case .bodyMassIndex: "BMI"
        case .leanBodyMass: "Lean body mass"
        case .height: "Height"
        case .basalEnergy: "Resting energy"
        case .activeEnergy: "Active energy"
        case .workout: "Workouts"
        case .workoutEnergy: "Workout energy"
        case .sleep: "Sleep"
        case .stepCount: "Steps"
        }
    }
}
