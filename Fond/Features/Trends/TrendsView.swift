import SwiftUI

struct TrendsView: View {
    @Bindable var model: TrendsViewModel

    var body: some View {
        ZStack {
            AppPalette.paper.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 26) {
                    header
                    content
                    FloatingTabContentClearance()
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 24)
                .padding(.top, 22)
                .padding(.bottom, 42)
            }
            .refreshable { await model.load() }
            .padding(.bottom, FondTheme.floatingTabContentClearance)
        }
        .task { await model.load() }
        .navigationTitle("Trends")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.paper, for: .navigationBar)
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("TRENDS · THE LONG VIEW")
                .font(.caption.weight(.semibold))
                .tracking(1.35)
                .foregroundStyle(AppPalette.moss)
            Text("Let the pattern earn your trust.")
                .editorialTitle()
                .accessibilityAddTraits(.isHeader)
            Text("Only complete days and stable weight evidence can change a future target.")
                .editorialBody()
        }
    }

    @ViewBuilder
    private var content: some View {
        if let summary = model.summary {
            evidence(summary)
        } else if let emptyReason = model.emptyReason {
            empty(emptyReason)
        } else if let errorMessage = model.errorMessage {
            Text(errorMessage)
                .editorialBody()
                .accessibilityIdentifier("trends-error")
        } else {
            ProgressView("Reading your saved evidence")
                .tint(AppPalette.terracotta)
                .foregroundStyle(AppPalette.secondaryInk)
        }
    }

    private func evidence(_ summary: TrendsSummary) -> some View {
        VStack(alignment: .leading, spacing: 28) {
            VStack(alignment: .leading, spacing: 12) {
                sectionLabel("SMOOTHED WEIGHT")
                WeightTrendChart(
                    points: summary.weightPoints,
                    textualSummary: summary.textualWeightSummary
                )
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Smoothed weight trend")
                .accessibilityValue(summary.textualWeightSummary)
                .accessibilityIdentifier("weight-trend-chart")
                Text(summary.textualWeightSummary)
                    .font(.footnote)
                    .foregroundStyle(AppPalette.secondaryInk)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("weight-trend-text-summary")
            }

            VStack(alignment: .leading, spacing: 14) {
                sectionLabel("EVIDENCE SNAPSHOT")
                ViewThatFits(in: .horizontal) {
                    VStack(spacing: 14) {
                        HStack(alignment: .top, spacing: 22) {
                            metric("AVG CONFIRMED", summary.averageConfirmedIntakeKcal, unit: "kcal")
                            metric("AVG TARGET", summary.averageTargetKcal, unit: "kcal")
                        }
                        HStack(alignment: .top, spacing: 22) {
                            metric("EST. DEFICIT", summary.estimatedDailyDeficitKcal, unit: "kcal/day")
                            metric("SMOOTHED WEIGHT", summary.smoothedWeightPounds, unit: "lb", fractionDigits: 1)
                        }
                    }
                    VStack(alignment: .leading, spacing: 14) {
                        metric("AVG CONFIRMED", summary.averageConfirmedIntakeKcal, unit: "kcal")
                        metric("AVG TARGET", summary.averageTargetKcal, unit: "kcal")
                        metric("EST. DEFICIT", summary.estimatedDailyDeficitKcal, unit: "kcal/day")
                        metric("SMOOTHED WEIGHT", summary.smoothedWeightPounds, unit: "lb", fractionDigits: 1)
                    }
                }
                Divider().foregroundStyle(AppPalette.rule)
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 28) {
                        countMetric("COMPLETE DAYS", summary.completeDayCount)
                        countMetric("WEIGH-INS", summary.weighInCount)
                    }
                    VStack(alignment: .leading, spacing: 12) {
                        countMetric("COMPLETE DAYS", summary.completeDayCount)
                        countMetric("WEIGH-INS", summary.weighInCount)
                    }
                }
            }

            calibration(summary)
        }
        .accessibilityIdentifier("trends-evidence")
    }

    private func calibration(_ summary: TrendsSummary) -> some View {
        VStack(alignment: .leading, spacing: 11) {
            sectionLabel("WEEKLY CALIBRATION")
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(summary.eligibility == .eligible ? "Eligible" : "Target held")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(AppPalette.ink)
                Spacer(minLength: 8)
                Text(adjustmentLabel(summary.appliedChangeKcal))
                    .font(.body.monospacedDigit().weight(.semibold))
                    .foregroundStyle(summary.appliedChangeKcal == 0 ? AppPalette.moss : AppPalette.terracotta)
            }
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("trends-eligibility")
            Text(summary.adjustmentExplanation)
                .editorialBody()
                .accessibilityIdentifier("trends-adjustment-reason")
        }
        .padding(.top, 2)
    }

    private func empty(_ reason: TrendsEmptyReason) -> some View {
        VStack(alignment: .leading, spacing: 18) {
            Rectangle()
                .fill(AppPalette.terracotta)
                .frame(width: 36, height: 3)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 10) {
                Text(reason == .noCompleteDays
                     ? "A pattern needs complete days."
                     : "Targets need a little more context.")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(AppPalette.ink)
                Text(reason == .noCompleteDays
                     ? "Log meals honestly, then mark representative days complete in History. Fond won’t calibrate from partial records."
                     : "Fond found complete days without matching saved targets, so it is holding calibration until the record is consistent.")
                    .editorialBody()
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("trends-empty")
    }

    private func sectionLabel(_ title: String) -> some View {
        Text(title)
            .font(.caption.weight(.semibold))
            .tracking(1.2)
            .foregroundStyle(AppPalette.moss)
    }

    private func metric(
        _ label: String,
        _ value: Double?,
        unit: String,
        fractionDigits: Int = 0
    ) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.caption2.weight(.semibold))
                .tracking(0.8)
                .foregroundStyle(AppPalette.moss)
            Text(value.map {
                "\($0.formatted(.number.precision(.fractionLength(fractionDigits)))) \(unit)"
            } ?? "Not enough evidence")
                .font(.body.monospacedDigit().weight(.semibold))
                .foregroundStyle(AppPalette.ink)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    private func countMetric(_ label: String, _ value: Int) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.caption2.weight(.semibold))
                .tracking(0.8)
                .foregroundStyle(AppPalette.moss)
            Text(value.formatted())
                .font(.title3.monospacedDigit().weight(.semibold))
                .foregroundStyle(AppPalette.ink)
        }
        .accessibilityElement(children: .combine)
    }

    private func adjustmentLabel(_ change: Double) -> String {
        guard change != 0 else { return "No change" }
        return "\(change > 0 ? "+" : "")\(change.formatted(.number.precision(.fractionLength(0)))) kcal"
    }
}
