import SwiftUI

struct RootView: View {
    @Bindable var router: AppRouter

    var body: some View {
        if router.onboarding.step == .complete {
            TodayView(model: router.onboarding)
        } else {
            OnboardingView(model: router.onboarding)
        }
    }
}

private struct TodayView: View {
    let model: OnboardingViewModel
    @ScaledMetric(relativeTo: .largeTitle) private var targetSize = 64


    var body: some View {
        ZStack {
            AppPalette.paper.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 28) {
                    Text("TODAY")
                        .font(.caption.weight(.semibold))
                        .tracking(1.6)
                        .foregroundStyle(AppPalette.moss)
                    Text("Today")
                        .font(.system(.largeTitle, design: .serif, weight: .semibold))
                        .foregroundStyle(AppPalette.ink)
                        .accessibilityAddTraits(.isHeader)

                    if let target = model.selectedTarget {
                        VStack(alignment: .leading, spacing: 8) {
                            Text(target.targetKcal, format: .number.precision(.fractionLength(0)))
                                .font(.system(size: targetSize, weight: .medium, design: .serif))
                                .foregroundStyle(AppPalette.ink)
                                .minimumScaleFactor(0.7)
                            Text("calorie target")
                                .font(.title3)
                                .foregroundStyle(AppPalette.secondaryInk)
                        }
                        .accessibilityElement(children: .combine)
                        .accessibilityLabel("Today’s calorie target, \(target.targetKcal.formatted(.number.precision(.fractionLength(0)))) calories")
                        .accessibilityIdentifier("today-target")

                        Divider().foregroundStyle(AppPalette.rule)

                        Text("A first estimate, not a verdict. Log what you eat and Fond will learn from the trend.")
                            .editorialBody()
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(28)
            }
        }
    }
}
