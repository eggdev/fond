import SwiftUI

struct GoalPaceView: View {
    @Bindable var model: OnboardingViewModel
    @State private var saveError: String?

    var body: some View {
        EditorialScaffold(chapter: "05 · YOUR PACE") {
            VStack(alignment: .leading, spacing: 14) {
                Text("Choose a pace you can live with.")
                    .editorialTitle()
                    .accessibilityAddTraits(.isHeader)
                Text("A calorie target only helps when the pace fits real life. Start conservatively; Fond can adjust after it sees your actual weight trend.")
                    .editorialBody()
            }

            VStack(spacing: 10) {
                ForEach(OnboardingViewModel.lossRates, id: \.self) { rate in
                    Button {
                        model.selectedLossRate = rate
                        saveError = nil
                    } label: {
                        HStack(spacing: 14) {
                            ZStack {
                                Circle()
                                    .stroke(
                                        model.selectedLossRate == rate ? AppPalette.terracotta : AppPalette.rule,
                                        lineWidth: model.selectedLossRate == rate ? 6 : 1
                                    )
                                    .frame(width: 22, height: 22)
                            }
                            .accessibilityHidden(true)

                            Text("\(rate.formatted(.number.precision(.fractionLength(0...2)))) lb per week")
                                .font(.body.weight(.medium))
                                .foregroundStyle(AppPalette.ink)
                            Spacer()
                            Text(rateCaption(rate))
                                .font(.caption)
                                .foregroundStyle(AppPalette.secondaryInk)
                        }
                        .padding(.vertical, 15)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(rate.formatted(.number.precision(.fractionLength(0...2)))) lb per week")
                    .accessibilityValue(model.selectedLossRate == rate ? "Selected" : "Not selected")
                }
            }
            .padding(.top, 2)

            VStack(alignment: .leading, spacing: 5) {
                Text(model.paceSafetyLabel)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(model.isSelectedPaceRecommended ? AppPalette.moss : AppPalette.terracotta)
                Text("Fond checks the pace against your estimated resting needs and weekly body-weight percentage before saving it.")
                    .font(.footnote)
                    .foregroundStyle(AppPalette.secondaryInk)
                    .fixedSize(horizontal: false, vertical: true)
            }

            if let saveError {
                Text(saveError)
                    .font(.footnote)
                    .foregroundStyle(AppPalette.error)
                    .accessibilityLabel("Error: \(saveError)")
            }
        } action: {
            Button("Choose this pace") {
                Task {
                    do {
                        try await model.saveGoal()
                    } catch {
                        saveError = "Fond needs complete profile details before it can check this pace."
                    }
                }
            }
            .primaryActionStyle()
        }
    }

    private func rateCaption(_ rate: Double) -> String {
        switch rate {
        case 0.25: "Gentle"
        case 0.5: "Gradual"
        case 1: "Steady"
        case 1.5: "Faster"
        default: "Fastest"
        }
    }
}
