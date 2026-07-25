import SwiftUI

/// The Plan tab: the pace you have chosen, the targets it produces, and the
/// rules that adapt them.
struct PlanView: View {
    @Bindable var model: PlanViewModel

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: FondMetrics.Space.section) {
                Text("Plan")
                    .fondType(FondTypography.title())
                    .foregroundStyle(FondColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)

                goalCard
                targetsCard
                adaptationCard
                schedulingRow

                if let errorMessage = model.errorMessage {
                    Text(errorMessage)
                        .fondType(FondTypography.metadata())
                        .foregroundStyle(FondColor.State.needsCare)
                        .accessibilityIdentifier("plan-error")
                }
            }
            .padding(.horizontal, FondMetrics.Space.gutter)
            .padding(.top, FondMetrics.Space.step12)
            .padding(.bottom, FondMetrics.Space.tabBarClearance)
        }
        .background(FondColor.canvas.ignoresSafeArea())
        .task { await model.load() }
    }

    // MARK: - Goal

    private var goalCard: some View {
        FondCard(surface: .raised, padding: FondMetrics.Space.gutter) {
            VStack(alignment: .leading, spacing: FondMetrics.Space.step16) {
                MicroLabel("Goal", color: FondColor.brass)

                HStack(alignment: .firstTextBaseline, spacing: FondMetrics.Space.step8) {
                    Text(formattedRate)
                        .fondType(FondTypography.metric(size: 30))
                        .foregroundStyle(FondColor.textPrimary)
                    Text("lb per week")
                        .fondType(FondTypography.unit(forNumeralSize: 30))
                        .foregroundStyle(FondColor.textSecondary)
                }
                .accessibilityElement(children: .combine)
                .accessibilityLabel("Losing \(formattedRate) pounds per week")
                .accessibilityIdentifier("plan-current-rate")

                rateSelector
                projectionLine
            }
        }
    }

    private var rateSelector: some View {
        HStack(spacing: FondMetrics.Space.step8) {
            ForEach(model.availableLossRates, id: \.self) { rate in
                let isSelected = rate == model.lossRatePoundsPerWeek
                Button {
                    Task { await model.setLossRate(rate) }
                } label: {
                    Text(Self.rateFormatter.string(from: rate as NSNumber) ?? "\(rate)")
                        .fondType(FondTypography.rowTitle(size: 14))
                        .foregroundStyle(isSelected ? FondColor.canvas : FondColor.textSecondary)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: FondMetrics.minimumTapTarget)
                        .background(isSelected ? FondColor.brass : .clear)
                        .clipShape(Capsule())
                        .overlay {
                            Capsule().stroke(isSelected ? .clear : FondColor.borderStrong, lineWidth: 1)
                        }
                }
                .buttonStyle(.plain)
                .accessibilityLabel("\(rate.formatted()) pounds per week")
                .accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
                .accessibilityIdentifier("plan-rate-\(rate)")
            }
        }
    }

    @ViewBuilder
    private var projectionLine: some View {
        if let projection = model.projection {
            Text(projectionText(projection))
                .fondType(FondTypography.metadata(size: 13))
                .foregroundStyle(FondColor.textTertiary)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("plan-projection")
        } else {
            Text("Fond will project a date once it knows your goal weight and a recent weigh-in.")
                .fondType(FondTypography.metadata(size: 13))
                .foregroundStyle(FondColor.textTertiary)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("plan-projection-unavailable")
        }
    }

    private func projectionText(_ projection: PlanProjection) -> String {
        let current = projection.currentPounds.formatted(.number.precision(.fractionLength(1)))
        let goal = projection.goalPounds.formatted(.number.precision(.fractionLength(0)))
        let date = projection.arrivesOn.formatted(.dateTime.day().month(.abbreviated))
        return "\(current) lb now → \(goal) lb by \(date) at this rate. "
            + "Fond will slow the rate on weeks with poor sleep or heavy training."
    }

    // MARK: - Targets

    private var targetsCard: some View {
        FondCard(padding: 0) {
            VStack(spacing: 0) {
                ForEach(Array(targetRows.enumerated()), id: \.offset) { index, row in
                    StatRow(label: row.label, value: row.value)
                        .padding(.horizontal, FondMetrics.Space.step16)
                    if index < targetRows.count - 1 {
                        FondDivider()
                    }
                }
            }
        }
        .accessibilityIdentifier("plan-targets")
    }

    private var targetRows: [(label: String, value: String)] {
        var rows: [(String, String)] = []
        if let target = model.target {
            rows.append(("Daily calories", "\(target.targetKcal.formatted(.number.precision(.fractionLength(0)))) kcal"))
        } else {
            rows.append(("Daily calories", "Not set yet"))
        }
        if let protein = model.proteinTarget {
            let floor = protein.range.minimumGrams.formatted(.number.precision(.fractionLength(0)))
            rows.append(("Protein floor", "\(floor) g"))
        }
        if let floor = model.restingFloorKcal {
            let value = floor.formatted(.number.precision(.fractionLength(0)))
            rows.append(("Never go below", "\(value) kcal"))
        }
        return rows
    }

    // MARK: - Adaptation

    private var adaptationCard: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
            MicroLabel("Adaptation rules")

            FondCard(padding: 0) {
                VStack(spacing: 0) {
                    ForEach(Array(model.adaptationRules.enumerated()), id: \.element.id) { index, rule in
                        Toggle(rule.title, isOn: .constant(rule.isActive))
                            .toggleStyle(.fond)
                            .fondType(FondTypography.rowTitle())
                            .foregroundStyle(FondColor.textBodyWarm)
                            .disabled(true)
                            .padding(.horizontal, FondMetrics.Space.step16)
                            .accessibilityHint("Reflects how Fond currently adapts. Not editable yet.")
                            .accessibilityIdentifier("plan-rule-\(rule.id)")
                        if index < model.adaptationRules.count - 1 {
                            FondDivider()
                        }
                    }
                }
            }
        }
    }

    private var schedulingRow: some View {
        HStack {
            Text("Meal & training scheduling")
                .fondType(FondTypography.rowTitle())
                .foregroundStyle(FondColor.textTertiary)
            Spacer(minLength: FondMetrics.Space.step12)
            Chip("Coming soon", style: .muted)
        }
        .padding(FondMetrics.Space.step16)
        .frame(minHeight: FondMetrics.minimumTapTarget)
        .overlay {
            RoundedRectangle(cornerRadius: FondMetrics.Radius.card, style: .continuous)
                .strokeBorder(FondColor.border, style: StrokeStyle(lineWidth: 1, dash: [4, 4]))
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("plan-scheduling-soon")
    }

    // MARK: - Formatting

    private static let rateFormatter: NumberFormatter = {
        let formatter = NumberFormatter()
        formatter.minimumFractionDigits = 0
        formatter.maximumFractionDigits = 2
        formatter.negativePrefix = "−"
        return formatter
    }()

    private var formattedRate: String {
        "−" + (Self.rateFormatter.string(from: model.lossRatePoundsPerWeek as NSNumber) ?? "")
    }
}
