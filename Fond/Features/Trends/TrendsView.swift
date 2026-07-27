import SwiftUI

struct TrendsView: View {
    @Bindable var model: TrendsViewModel
    let refresh: () async -> Void

    var body: some View {
        ZStack {
            FondColor.canvas.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: FondMetrics.Space.section) {
                    header
                    pinnedMetrics
                    content
                    Color.clear.frame(height: FondMetrics.Space.tabBarClearance).accessibilityHidden(true)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, FondMetrics.Space.gutter)
                .padding(.top, FondMetrics.Space.step12)
                .padding(.bottom, FondMetrics.Space.step48)
            }
            .refreshable { await refresh() }
        }
        .task { await model.load() }
        .toolbar(.hidden, for: .navigationBar)
    }

    private var header: some View {
        HStack(alignment: .firstTextBaseline) {
            Text("Trends")
                .fondType(FondTypography.title())
                .foregroundStyle(FondColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Spacer(minLength: FondMetrics.Space.step8)
            MicroLabel("Pinned")
        }
    }

    /// The five pinned cards. Each owns its own empty state: a metric with no
    /// readings says so rather than drawing a flat line at zero, which would
    /// claim a measurement nobody took.
    private var pinnedMetrics: some View {
        VStack(spacing: FondMetrics.Space.step12) {
            ForEach(model.pinnedMetrics) { metric in
                metricCard(metric)
            }
        }
    }

    private func metricCard(_ metric: TrendMetricCard) -> some View {
        FondCard(padding: 18) {
            VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
                HStack(alignment: .firstTextBaseline) {
                    Text(metric.title)
                        .fondType(FondTypography.rowTitle())
                        .foregroundStyle(FondColor.textPrimary)
                    Spacer(minLength: FondMetrics.Space.step8)
                    MicroLabel(metric.qualifier)
                }

                HStack(alignment: .bottom) {
                    if let value = metric.value {
                        HStack(alignment: .firstTextBaseline, spacing: 3) {
                            Text(value)
                                .fondType(FondTypography.metric(size: 26))
                                .foregroundStyle(FondColor.textPrimary)
                            if !metric.unit.isEmpty {
                                Text(metric.unit)
                                    .fondType(FondTypography.unit(forNumeralSize: 26))
                                    .foregroundStyle(FondColor.textSecondary)
                            }
                        }
                    } else {
                        Text("No readings yet")
                            .fondType(FondTypography.body())
                            .foregroundStyle(FondColor.textTertiary)
                    }
                    Spacer(minLength: FondMetrics.Space.step8)
                    Sparkline(points: metric.points, style: metric.style)
                }
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel(metricAccessibilityLabel(metric))
        .accessibilityIdentifier("trends-metric-\(metric.kind.rawValue)")
    }

    private func metricAccessibilityLabel(_ metric: TrendMetricCard) -> String {
        guard let value = metric.value else { return "\(metric.title). No readings yet." }
        return "\(metric.title). \(metric.qualifier) \(value) \(metric.unit)."
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: 28) {
            if let latestHealth = model.latestHealth {
                latestHealthEvidence(latestHealth, trends: model.summary)
            }
            if let healthErrorMessage = model.healthErrorMessage {
                statusMessage(healthErrorMessage, identifier: "health-refresh-error")
            }
            if let errorMessage = model.errorMessage {
                statusMessage(errorMessage, identifier: "trends-error")
            }
            trendContent
        }
    }

    @ViewBuilder
    private var trendContent: some View {
        if let summary = model.summary {
            evidence(summary)
        } else if let emptyReason = model.emptyReason {
            empty(emptyReason)
        } else if model.errorMessage == nil {
            ProgressView("Reading your saved evidence")
                .tint(FondColor.brass)
                .foregroundStyle(FondColor.textSecondary)
        }
    }

    private func latestHealthEvidence(_ summary: LatestHealthSummary, trends: TrendsSummary?) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            sectionLabel("APPLE HEALTH · LATEST")
            HStack(alignment: .top, spacing: 22) {
                liveMetric(
                    "LATEST WEIGHT",
                    summary.latestWeightPounds.map {
                        "\($0.formatted(.number.precision(.fractionLength(1)))) lb"
                    },
                    detail: measurementDetail(summary.latestWeightLocalDay),
                    identifier: "live-health-weight"
                )
                liveMetric(
                    "LAST SLEEP",
                    summary.lastSleepHours.map {
                        "\($0.formatted(.number.precision(.fractionLength(1)))) hr"
                    },
                    detail: measurementDetail(summary.lastSleepLocalDay),
                    identifier: "live-health-sleep"
                )
            }
            Divider().foregroundStyle(FondColor.border)
            HStack(alignment: .top, spacing: 22) {
                liveMetric(
                    "ACTIVE TODAY",
                    calorieLabel(summary.activeEnergyTodayKcal),
                    detail: "So far today",
                    identifier: "live-health-active-today"
                )
                liveMetric(
                    "ACTIVE YESTERDAY",
                    calorieLabel(summary.activeEnergyYesterdayKcal),
                    detail: "Completed day",
                    identifier: "live-health-active-yesterday"
                )
            }
            Divider().foregroundStyle(FondColor.border)
            sectionLabel("BODY COMPOSITION")
            ForEach(bodyCompositionMetrics, id: \.self) { metric in
                bodyCompositionRow(
                    metric,
                    reading: summary.bodyCompositionReadings.first { $0.metric == metric }
                )
            }
            if let association = bodyCompositionAssociation(health: summary, trends: trends) {
                Text(association)
                    .font(.footnote)
                    .foregroundStyle(FondColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("body-composition-association")
            }
            if let newestSampleAt = summary.newestSampleAt {
                Text(
                    "Newest sample \(newestSampleAt.formatted(date: .abbreviated, time: .shortened)). "
                        + "Fond refreshes Apple Health when it opens and keeps these readings on this iPhone."
                )
                .font(.footnote)
                .foregroundStyle(FondColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            }
        }
        .accessibilityIdentifier("live-health-summary")
    }

    private func statusMessage(_ message: String, identifier: String) -> some View {
        Text(message)
            .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
            .accessibilityIdentifier(identifier)
    }

    private func liveMetric(
        _ label: String,
        _ value: String?,
        detail: String,
        identifier: String
    ) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.caption2.weight(.semibold))
                .tracking(0.8)
                .foregroundStyle(FondColor.State.optimal)
            Text(value ?? "No recent data")
                .font(.title3.monospacedDigit().weight(.semibold))
                .foregroundStyle(FondColor.textPrimary)
            Text(detail)
                .font(.footnote)
                .foregroundStyle(FondColor.textSecondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier(identifier)
    }

    private func calorieLabel(_ value: Double?) -> String? {
        value.map { "\($0.formatted(.number.precision(.fractionLength(0)))) kcal" }
    }

    private func measurementDetail(_ localDay: String?) -> String {
        guard let localDay,
              let date = LocalDay.date(for: localDay)
        else {
            return "No measurement date"
        }
        return "Measured \(date.formatted(.dateTime.month(.abbreviated).day()))"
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
                    .foregroundStyle(FondColor.textSecondary)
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
                Divider().foregroundStyle(FondColor.border)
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

            VStack(alignment: .leading, spacing: 14) {
                sectionLabel("MACRO TREND · COMPLETE DAYS")
                macroWindow("7-DAY AVERAGE", summary.weeklyMacros)
                Divider().foregroundStyle(FondColor.border)
                macroWindow("30-DAY AVERAGE", summary.monthlyMacros)
                if let target = summary.proteinTarget {
                    Text(
                        target.source == .manual
                            ? "Protein target uses your manual range."
                            : "Protein target is suggested from your selected target-weight range."
                    )
                    .font(.footnote)
                    .foregroundStyle(FondColor.textSecondary)
                }
                Text(
                    "Each macro average uses only complete days where that nutrient is known. "
                        + "Unknown values are excluded, never counted as zero."
                )
                .font(.footnote)
                .foregroundStyle(FondColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("trends-macro-coverage")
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
                    .foregroundStyle(FondColor.textPrimary)
                Spacer(minLength: 8)
                Text(adjustmentLabel(summary.appliedChangeKcal))
                    .font(.body.monospacedDigit().weight(.semibold))
                    .foregroundStyle(summary.appliedChangeKcal == 0 ? FondColor.State.optimal : FondColor.brass)
            }
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("trends-eligibility")
            Text(summary.adjustmentExplanation)
                .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
                .accessibilityIdentifier("trends-adjustment-reason")
        }
        .padding(.top, 2)
    }

    private func empty(_ reason: TrendsEmptyReason) -> some View {
        VStack(alignment: .leading, spacing: 18) {
            Rectangle()
                .fill(FondColor.brass)
                .frame(width: 36, height: 3)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 10) {
                Text(reason == .noCompleteDays
                     ? "A pattern needs complete days."
                     : "Targets need a little more context.")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(FondColor.textPrimary)
                Text(reason == .noCompleteDays
                     ? "Log meals honestly, then mark representative days complete in History. Fond won’t calibrate from partial records."
                     : "Fond found complete days without matching saved targets, so it is holding calibration until the record is consistent.")
                    .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("trends-empty")
    }

    private func sectionLabel(_ title: String) -> some View {
        Text(title)
            .font(.caption.weight(.semibold))
            .tracking(1.2)
            .foregroundStyle(FondColor.State.optimal)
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
                .foregroundStyle(FondColor.State.optimal)
            Text(value.map {
                "\($0.formatted(.number.precision(.fractionLength(fractionDigits)))) \(unit)"
            } ?? "Not enough evidence")
                .font(.body.monospacedDigit().weight(.semibold))
                .foregroundStyle(FondColor.textPrimary)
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
                .foregroundStyle(FondColor.State.optimal)
            Text(value.formatted())
                .font(.title3.monospacedDigit().weight(.semibold))
                .foregroundStyle(FondColor.textPrimary)
        }
        .accessibilityElement(children: .combine)
    }

    private func macroWindow(_ label: String, _ window: MacroWindowSummary) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(label)
                .font(.caption2.weight(.semibold))
                .tracking(0.8)
                .foregroundStyle(FondColor.State.optimal)
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .top, spacing: 22) {
                    macroMetric(
                        "PROTEIN",
                        window.averageProteinGrams,
                        complete: window.proteinCompleteDayCount == window.completeDayCount
                    )
                    macroMetric(
                        "CARBOHYDRATE",
                        window.averageCarbohydrateGrams,
                        complete: window.carbohydrateCompleteDayCount == window.completeDayCount
                    )
                    macroMetric(
                        "FAT",
                        window.averageFatGrams,
                        complete: window.fatCompleteDayCount == window.completeDayCount
                    )
                }
                VStack(alignment: .leading, spacing: 10) {
                    macroMetric(
                        "PROTEIN",
                        window.averageProteinGrams,
                        complete: window.proteinCompleteDayCount == window.completeDayCount
                    )
                    macroMetric(
                        "CARBOHYDRATE",
                        window.averageCarbohydrateGrams,
                        complete: window.carbohydrateCompleteDayCount == window.completeDayCount
                    )
                    macroMetric(
                        "FAT",
                        window.averageFatGrams,
                        complete: window.fatCompleteDayCount == window.completeDayCount
                    )
                }
            }
            Text(macroWindowDetail(window))
                .font(.footnote)
                .foregroundStyle(FondColor.textSecondary)
        }
    }

    private func macroMetric(_ label: String, _ value: Double?, complete: Bool) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.caption2.weight(.semibold))
                .tracking(0.8)
                .foregroundStyle(FondColor.State.optimal)
            Text(value.map {
                "\(complete ? "" : "≥")\($0.formatted(.number.precision(.fractionLength(0...1)))) g"
            } ?? "Not enough evidence")
            .font(.body.monospacedDigit().weight(.semibold))
            .foregroundStyle(FondColor.textPrimary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    private func macroWindowDetail(_ window: MacroWindowSummary) -> String {
        let evidence = "\(window.completeDayCount) complete days in this \(window.calendarDayCount)-day window"
        guard let adherence = window.proteinTargetReachedPercent else {
            return "\(evidence) · No protein adherence rate yet."
        }
        return "\(evidence) · "
            + "\(adherence.formatted(.number.precision(.fractionLength(0))))% of "
            + "\(window.proteinCompleteDayCount) protein-complete days reached the target minimum."
    }

    private var bodyCompositionMetrics: [HealthMetric] {
        [.bodyFatPercentage, .bodyMassIndex, .leanBodyMass]
    }

    private func bodyCompositionRow(
        _ metric: HealthMetric,
        reading: BodyCompositionReading?
    ) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text(bodyCompositionLabel(metric))
                    .font(.body)
                    .foregroundStyle(FondColor.textPrimary)
                Spacer(minLength: 12)
                Text(reading.map {
                    "\($0.value.formatted(.number.precision(.fractionLength(1)))) \($0.unit)"
                } ?? "Unavailable")
                .font(.body.monospacedDigit().weight(.semibold))
                .foregroundStyle(FondColor.textPrimary)
            }
            Text(bodyCompositionDetail(reading))
                .font(.footnote)
                .foregroundStyle(FondColor.textSecondary)
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("body-composition-\(metric.rawValue)")
    }

    private func bodyCompositionDetail(_ reading: BodyCompositionReading?) -> String {
        guard let reading else {
            return "No direct Apple Health sample and no supported derivation."
        }
        var details: [String] = []
        if reading.isStale {
            details.append("Stale")
        }
        if reading.evidenceKind == .imported {
            let source = [reading.sourceDevice, reading.sourceBundle]
                .compactMap { $0 }
                .joined(separator: " · ")
            details.append(source.isEmpty ? "Direct Apple Health sample" : "Direct · \(source)")
        } else {
            details.append("Derived from weight and direct body measurements")
        }
        details.append(measurementDetail(reading.localDay))
        if let change = reading.change, let start = reading.changeStartLocalDay {
            let sign = change > 0 ? "+" : ""
            details.append(
                "\(sign)\(change.formatted(.number.precision(.fractionLength(1)))) "
                    + "\(reading.unit) since \(start) · \(reading.sampleCount) samples"
            )
        } else if reading.sampleCount > 0 {
            details.append("\(reading.sampleCount) sample\(reading.sampleCount == 1 ? "" : "s") in 8 weeks")
        }
        return details.joined(separator: " · ")
    }

    private func bodyCompositionAssociation(
        health: LatestHealthSummary,
        trends: TrendsSummary?
    ) -> String? {
        guard let trends else { return nil }
        let bodyFat = health.bodyCompositionReadings.first { $0.metric == .bodyFatPercentage }
        let leanMass = health.bodyCompositionReadings.first { $0.metric == .leanBodyMass }
        let favorableChange = bodyFat?.change.map { $0 < 0 } == true
            || leanMass?.change.map { $0 > 0 } == true
        let isAboveRange = health.latestWeightPounds.flatMap { weight in
            trends.targetWeightRange.map { weight > $0.maximumPounds }
        } == true
        if favorableChange, isAboveRange {
            return "Weight is still above your selected range while body composition moved favorably. "
                + "Fond treats that as meaningful context, but it never moves your chosen range automatically."
        }
        guard let protein = trends.weeklyMacros.averageProteinGrams,
              bodyFat?.change != nil || leanMass?.change != nil else {
            return nil
        }
        return "Across the same recent evidence, protein averaged "
            + "\(protein.formatted(.number.precision(.fractionLength(0...1)))) g/day while body composition changed. "
            + "This is an association, not evidence that protein caused the change."
    }

    private func bodyCompositionLabel(_ metric: HealthMetric) -> String {
        switch metric {
        case .bodyFatPercentage: "Body fat"
        case .bodyMassIndex: "BMI"
        case .leanBodyMass: "Lean body mass"
        case .bodyMass: "Weight"
        case .height: "Height"
        case .basalEnergy: "Resting energy"
        case .activeEnergy: "Active energy"
        case .workout: "Workout"
        case .workoutEnergy: "Workout energy"
        case .sleep: "Sleep"
        case .stepCount: "Steps"
        }
    }

    private func adjustmentLabel(_ change: Double) -> String {
        guard change != 0 else { return "No change" }
        return "\(change > 0 ? "+" : "")\(change.formatted(.number.precision(.fractionLength(0)))) kcal"
    }
}
