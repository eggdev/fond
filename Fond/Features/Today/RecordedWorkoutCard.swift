import SwiftUI

/// Sessions read back from Apple Health, plus the placeholder for guided
/// training that does not exist yet.
///
/// A day with no recorded session hides the card rather than showing an empty
/// one — a blank card reads as a failure to load.
struct RecordedWorkoutCard: View {
    let workouts: [RecordedWorkout]

    var body: some View {
        FondCard(padding: 0) {
            VStack(alignment: .leading, spacing: 0) {
                header
                ForEach(workouts) { workout in
                    row(workout)
                    FondDivider()
                }
                comingSoonRow
            }
        }
        .accessibilityIdentifier("today-recorded-workouts")
    }

    private var header: some View {
        HStack {
            MicroLabel("Recorded")
            Spacer(minLength: FondMetrics.Space.step8)
            MicroLabel("Apple Health")
        }
        .padding(.horizontal, FondMetrics.Space.step16)
        .padding(.top, FondMetrics.Space.step16)
        .padding(.bottom, FondMetrics.Space.step12)
    }

    private func row(_ workout: RecordedWorkout) -> some View {
        HStack(spacing: FondMetrics.Space.step12) {
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .fill(FondColor.hairline)
                .frame(width: 38, height: 38)
                .overlay {
                    Image(systemName: "figure.run")
                        .font(.system(size: 17, weight: .medium))
                        .foregroundStyle(FondColor.textSecondary)
                }
                .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: 2) {
                Text(workout.activityName ?? "Workout")
                    .fondType(FondTypography.rowTitle(size: 15))
                    .foregroundStyle(FondColor.textPrimary)
                Text(metadata(workout))
                    .fondType(FondTypography.metadata(size: 13))
                    .foregroundStyle(FondColor.textTertiary)
            }

            Spacer(minLength: 0)

            if let energy = workout.energyKilocalories {
                HStack(alignment: .firstTextBaseline, spacing: 2) {
                    Text(energy.rounded().formatted(.number.precision(.fractionLength(0))))
                        .fondType(FondTypography.value(size: 16))
                        .foregroundStyle(FondColor.textPrimary)
                    Text("kcal")
                        .fondType(FondTypography.unit(forNumeralSize: 16, ratio: 0.72))
                        .foregroundStyle(FondColor.textTertiary)
                }
            }
        }
        .padding(.horizontal, FondMetrics.Space.step16)
        .padding(.bottom, FondMetrics.Space.step16)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(accessibilityLabel(workout))
        .accessibilityIdentifier("today-workout-\(workout.id.uuidString)")
    }

    private var comingSoonRow: some View {
        HStack {
            Text("Planned training & guided sessions")
                .fondType(FondTypography.rowTitle())
                .foregroundStyle(FondColor.textTertiary)
            Spacer(minLength: FondMetrics.Space.step8)
            Chip("Coming soon", style: .muted)
        }
        .padding(FondMetrics.Space.step16)
        .frame(minHeight: FondMetrics.minimumTapTarget)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("today-training-soon")
    }

    private func metadata(_ workout: RecordedWorkout) -> String {
        let minutes = Int((workout.durationSeconds / 60).rounded())
        let time = workout.startAt.formatted(.dateTime.hour().minute())
        return "\(time) · \(minutes) min"
    }

    private func accessibilityLabel(_ workout: RecordedWorkout) -> String {
        var parts = [workout.activityName ?? "Workout", metadata(workout)]
        if let energy = workout.energyKilocalories {
            parts.append("\(energy.rounded().formatted(.number.precision(.fractionLength(0)))) calories")
        }
        return parts.joined(separator: ", ")
    }
}
