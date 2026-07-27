import SwiftUI

/// The drill-down from the calorie hero: how the day accumulated.
///
/// The series is derived from the day's logged entries rather than computed
/// independently, so its endpoint equals the hero's total by construction. A
/// separately-computed series would drift from the number it is meant to explain.
struct EnergyDetailView: View {
    let meals: [Meal]
    let target: Double?
    let localDay: String

    @State private var scrubIndex: Int?
    @State private var range: TrendRange = .day

    /// Cumulative kcal after each entry, starting from an empty day.
    var series: [ScrubPoint] {
        let ordered = meals.sorted { $0.consumedAt < $1.consumedAt }
        guard let first = ordered.first else { return [] }

        var running = 0.0
        var points = [ScrubPoint(id: 0, occurredAt: startOfDay(before: first.consumedAt), value: 0)]
        for (index, meal) in ordered.enumerated() {
            running += meal.confirmedCalories
            points.append(ScrubPoint(id: index + 1, occurredAt: meal.consumedAt, value: running))
        }
        return points
    }

    private var readout: ScrubPoint? {
        guard let scrubIndex, series.indices.contains(scrubIndex) else { return series.last }
        return series[scrubIndex]
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: FondMetrics.Space.section) {
                RangeSelector(
                    options: TrendRange.allCases,
                    selection: $range,
                    title: \.rawValue,
                    // Only the day range is wired; the rest render so the control
                    // reads correctly but cannot promise data it does not have.
                    isEnabled: { $0 == .day }
                )

                chartCard

                if !meals.isEmpty {
                    contributions
                }
            }
            .padding(.horizontal, FondMetrics.Space.gutter)
            .padding(.vertical, FondMetrics.Space.step16)
        }
        .background(FondColor.canvas.ignoresSafeArea())
        .navigationTitle("Energy intake")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var chartCard: some View {
        FondCard {
            VStack(alignment: .leading, spacing: FondMetrics.Space.step16) {
                header
                if series.count >= 2 {
                    ScrubChart(points: series, scrubIndex: $scrubIndex)
                } else {
                    emptyChart
                }
            }
        }
        .accessibilityIdentifier("energy-detail-chart")
    }

    private var header: some View {
        HStack(alignment: .firstTextBaseline) {
            VStack(alignment: .leading, spacing: 2) {
                HStack(alignment: .firstTextBaseline, spacing: FondMetrics.Space.step4) {
                    Text((readout?.value ?? 0).rounded().formatted(.number.precision(.fractionLength(0))))
                        .fondType(FondTypography.metric(size: 32))
                        .foregroundStyle(FondColor.textPrimary)
                    Text("kcal eaten")
                        .fondType(FondTypography.unit(forNumeralSize: 32))
                        .foregroundStyle(FondColor.textSecondary)
                }
            }
            Spacer(minLength: FondMetrics.Space.step8)
            if let readout {
                MicroLabel(readout.occurredAt.formatted(.dateTime.hour().minute()), color: FondColor.brass)
                    .accessibilityIdentifier("energy-detail-timestamp")
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("energy-detail-readout")
    }

    private var emptyChart: some View {
        Text("Nothing logged on this day yet.")
            .fondType(FondTypography.body())
            .foregroundStyle(FondColor.textSecondary)
            .frame(maxWidth: .infinity, minHeight: 160, alignment: .center)
            .accessibilityIdentifier("energy-detail-empty")
    }

    private var contributions: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
            MicroLabel("What contributed")
            FondCard(padding: 0) {
                VStack(spacing: 0) {
                    let ordered = meals.sorted { $0.consumedAt < $1.consumedAt }
                    ForEach(Array(ordered.enumerated()), id: \.element.id) { index, meal in
                        StatRow(
                            label: meal.items.first?.name ?? "Meal",
                            value: "\(meal.confirmedCalories.rounded().formatted(.number.precision(.fractionLength(0)))) kcal",
                            detail: MealOccasion(consumedAt: meal.consumedAt).rawValue
                        )
                        .padding(.horizontal, FondMetrics.Space.step16)
                        if index < ordered.count - 1 { FondDivider() }
                    }
                }
            }
        }
    }

    private func startOfDay(before date: Date) -> Date {
        Calendar.current.startOfDay(for: date)
    }
}
