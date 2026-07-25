import Foundation
import Observation

enum TrendsEligibility: Equatable, Sendable {
    case eligible
    case held
}

enum TrendsEmptyReason: Equatable, Sendable {
    case noCompleteDays
    case noTargets
}

struct SmoothedWeightPoint: Identifiable, Equatable, Sendable {
    var id: String { localDay }

    let localDay: String
    let dayIndex: Int
    let pounds: Double
}

struct MacroWindowSummary: Equatable, Sendable {
    let calendarDayCount: Int
    let completeDayCount: Int
    let proteinCompleteDayCount: Int
    let carbohydrateCompleteDayCount: Int
    let fatCompleteDayCount: Int
    let averageProteinGrams: Double?
    let averageCarbohydrateGrams: Double?
    let averageFatGrams: Double?
    let proteinTargetReachedPercent: Double?
}

struct BodyCompositionReading: Identifiable, Equatable, Sendable {
    var id: HealthMetric { metric }
    var isStale: Bool {
        guard let measured = LocalDay.date(for: localDay),
              let cutoff = Calendar.current.date(byAdding: .day, value: -14, to: .now) else {
            return false
        }
        return measured < cutoff
    }

    let metric: HealthMetric
    let value: Double
    let unit: String
    let localDay: String
    let evidenceKind: HealthEvidenceKind
    let sourceBundle: String?
    let sourceDevice: String?
    let change: Double?
    let changeStartLocalDay: String?
    let sampleCount: Int
}

struct LatestHealthSummary: Equatable, Sendable {
    let latestWeightPounds: Double?
    let latestWeightLocalDay: String?
    let lastSleepHours: Double?
    let lastSleepLocalDay: String?
    let activeEnergyTodayKcal: Double?
    let activeEnergyYesterdayKcal: Double?
    let newestSampleAt: Date?
    let bodyCompositionReadings: [BodyCompositionReading]
}

struct TrendsSummary: Equatable, Sendable {
    let smoothedWeightPounds: Double?
    let averageConfirmedIntakeKcal: Double
    let averageTargetKcal: Double
    let estimatedDailyDeficitKcal: Double?
    let averageProteinGrams: Double?
    let averageCarbohydrateGrams: Double?
    let averageFatGrams: Double?
    let macroCoverageComplete: Bool
    let weeklyMacros: MacroWindowSummary
    let monthlyMacros: MacroWindowSummary
    let proteinTarget: ProteinTarget?
    let targetWeightRange: TargetWeightRange?
    let completeDayCount: Int
    let weighInCount: Int
    let eligibility: TrendsEligibility
    let adjustmentReason: CalibrationReason
    let appliedChangeKcal: Double
    let adjustmentExplanation: String
    let textualWeightSummary: String
    let weightPoints: [SmoothedWeightPoint]
}

/// One pinned card on Trends: a headline value plus the shape behind it.
struct TrendMetricCard: Identifiable, Equatable {
    enum Kind: String { case energy, protein, weight, sleep, steps }

    var id: String { kind.rawValue }

    let kind: Kind
    let title: String
    /// Absent when there is no data yet — the card says so rather than showing a zero.
    let value: String?
    let unit: String
    let qualifier: String
    /// Oldest to newest; `nil` is a reading that was never taken.
    let points: [Double?]
    let style: Sparkline.Style
}

@MainActor
@Observable
final class TrendsViewModel {
    private(set) var summary: TrendsSummary?
    private(set) var latestHealth: LatestHealthSummary?
    private(set) var emptyReason: TrendsEmptyReason?
    private(set) var errorMessage: String?
    private(set) var healthErrorMessage: String?
    private(set) var pinnedMetrics: [TrendMetricCard] = []

    private let targetStore: TargetStore
    private let requestedThroughLocalDay: String?
    private let now: @Sendable () -> Date
    private let calendar: Calendar

    init(
        targetStore: TargetStore,
        throughLocalDay: String? = nil,
        calendar: Calendar = .current,
        now: @escaping @Sendable () -> Date = { .now }
    ) {
        self.targetStore = targetStore
        requestedThroughLocalDay = throughLocalDay
        self.calendar = calendar
        self.now = now
    }

    func load() async {
        let currentDate = now()
        let day = requestedThroughLocalDay
            ?? LocalDay.identifier(for: currentDate, calendar: calendar)
        let store = targetStore
        let calendar = calendar
        do {
            let loaded = try await Task.detached {
                let review = try WeeklyReviewOrchestrator(targetStore: store).reviewIfNeeded(
                    through: day,
                    now: currentDate
                )
                let goals = try SettingsStore(database: store.database).value(
                    for: GoalSettings.settingsKey,
                    as: GoalSettings.self
                )
                return (review, goals)
            }.value
            apply(loaded.0, goals: loaded.1)
        } catch {
            errorMessage = "Trends couldn’t refresh. Your saved records are still on this device."
        }
        do {
            latestHealth = try await Task.detached {
                try Self.loadLatestHealth(
                    store: HealthStore(database: store.database),
                    calendar: calendar,
                    throughLocalDay: day
                )
            }.value
            healthErrorMessage = nil
        } catch {
            healthErrorMessage = "Apple Health couldn’t update. Fond is showing your last saved readings."
        }

        await loadPinnedMetrics(through: day)
    }

    /// Builds the five pinned cards over a fixed recent window.
    ///
    /// Every series is materialised one slot per calendar day, so a day with no
    /// reading stays a hole rather than closing the gap and implying continuity
    /// that was never measured.
    private func loadPinnedMetrics(through day: String, days: Int = 14) async {
        let calendar = calendar
        let database = targetStore.database
        guard let end = LocalDay.date(for: day, calendar: calendar),
              let start = calendar.date(byAdding: .day, value: -(days - 1), to: end) else { return }

        let window = (0..<days).compactMap { offset in
            calendar.date(byAdding: .day, value: offset, to: start)
                .map { LocalDay.identifier(for: $0, calendar: calendar) }
        }
        let from = try? window.first.map { $0 }
        guard let fromDay = from ?? nil, let throughDay = window.last else { return }

        let aggregator = HealthAggregator(calendar: calendar)
        let loaded: (meals: [DaySummary], health: [DailyHealthAggregate])? = try? await Task.detached {
            let meals = try MealStore(database: database).daySummaries(
                fromLocalDay: fromDay,
                throughLocalDay: throughDay
            )
            let healthStore = HealthStore(database: database)
            var observations: [HealthObservation] = []
            for metric in [HealthMetric.sleep, .stepCount, .bodyMass] {
                observations += try healthStore.observations(
                    metric: metric,
                    fromLocalDay: fromDay,
                    throughLocalDay: throughDay
                )
            }
            return (meals, aggregator.dailyAggregates(from: observations))
        }.value

        guard let loaded else { return }

        let mealsByDay = Dictionary(uniqueKeysWithValues: loaded.meals.map { ($0.localDay, $0) })
        let healthByDay = Dictionary(uniqueKeysWithValues: loaded.health.map { ($0.localDay, $0) })

        let energy = window.map { mealsByDay[$0].map(\.confirmedCalories) }
        let protein = window.map { mealsByDay[$0].map(\.proteinGrams) }
        let sleep = window.map { healthByDay[$0]?.sleepSeconds.map { $0 / 3_600 } }
        let steps = window.map { healthByDay[$0]?.stepCount }
        let weight = window.map { day -> Double? in
            healthByDay[day]?.bodyMassKilograms.map { $0 * TargetWeightRange.poundsPerKilogram }
        }

        pinnedMetrics = [
            card(.energy, "Energy intake", energy, unit: "kcal", digits: 0, style: .line(FondColor.brass)),
            card(.protein, "Protein", protein, unit: "g", digits: 0, style: .line(FondColor.State.optimal)),
            card(.weight, "Weight", weight, unit: "lb", digits: 1, style: .line(FondColor.State.rest)),
            card(.sleep, "Sleep", sleep, unit: "h", digits: 1, style: .bars(FondColor.State.rest)),
            card(.steps, "Steps", steps, unit: "", digits: 0, style: .line(FondColor.State.good))
        ]
    }

    /// Weight and sleep report their latest reading; the rest report an average,
    /// because a single day's intake says nothing a trend card should headline.
    private func card(
        _ kind: TrendMetricCard.Kind,
        _ title: String,
        _ points: [Double?],
        unit: String,
        digits: Int,
        style: Sparkline.Style
    ) -> TrendMetricCard {
        let known = points.compactMap { $0 }
        let usesLatest = kind == .weight
        let headline: Double? = usesLatest
            ? known.last
            : (known.isEmpty ? nil : known.reduce(0, +) / Double(known.count))

        // A card with nothing behind it says so once, in the value slot. Pairing
        // "No readings yet" with "0-day average" states the same absence twice
        // and reads like a broken calculation.
        let qualifier = known.isEmpty
            ? ""
            : (usesLatest ? "Latest" : "\(known.count)-day average")

        return TrendMetricCard(
            kind: kind,
            title: title,
            value: headline?.formatted(.number.precision(.fractionLength(digits))),
            unit: unit,
            qualifier: qualifier,
            points: points,
            style: style
        )
    }

    private func apply(_ result: WeeklyReviewResult?, goals: GoalSettings?) {
        guard let result else {
            summary = nil
            emptyReason = .noCompleteDays
            errorMessage = nil
            return
        }
        let snapshot = result.snapshot
        guard snapshot.completeDayCount > 0,
              let averageIntake = snapshot.averageConfirmedIntakeKcal else {
            summary = nil
            emptyReason = .noCompleteDays
            errorMessage = nil
            return
        }
        guard let averageTarget = snapshot.averageTargetKcal else {
            summary = nil
            emptyReason = .noTargets
            errorMessage = nil
            return
        }

        let smoothed = Self.smoothedPoints(snapshot.weights, trend: result.trend)
        let estimatedDeficit = result.trend.weeklyChangePounds.isFinite
            ? max(0, -result.trend.weeklyChangePounds * 3_500 / 7)
            : nil
        let eligibility: TrendsEligibility = result.decision.reason == .adjusted
            || result.decision.reason == .belowThreshold
            ? .eligible
            : .held
        summary = TrendsSummary(
            smoothedWeightPounds: result.trend.medianWeightPounds.isFinite
                ? result.trend.medianWeightPounds
                : nil,
            averageConfirmedIntakeKcal: averageIntake,
            averageTargetKcal: averageTarget,
            estimatedDailyDeficitKcal: estimatedDeficit,
            averageProteinGrams: snapshot.averageProteinGrams,
            averageCarbohydrateGrams: snapshot.averageCarbohydrateGrams,
            averageFatGrams: snapshot.averageFatGrams,
            macroCoverageComplete: snapshot.macroCoverageComplete,
            weeklyMacros: Self.macroWindow(
                snapshot.macroDays,
                calendarDays: 7,
                through: snapshot.throughLocalDay,
                calendar: calendar,
                proteinTarget: goals?.proteinTarget
            ),
            monthlyMacros: Self.macroWindow(
                snapshot.macroDays,
                calendarDays: 30,
                through: snapshot.throughLocalDay,
                calendar: calendar,
                proteinTarget: goals?.proteinTarget
            ),
            proteinTarget: goals?.proteinTarget,
            targetWeightRange: goals?.targetWeightRange,
            completeDayCount: snapshot.completeDayCount,
            weighInCount: snapshot.weighInCount,
            eligibility: eligibility,
            adjustmentReason: result.decision.reason,
            appliedChangeKcal: result.decision.appliedChangeKcal,
            adjustmentExplanation: Self.explanation(for: result.decision.reason),
            textualWeightSummary: Self.textSummary(smoothed, trend: result.trend),
            weightPoints: smoothed
        )
        emptyReason = nil
        errorMessage = nil
    }

    private nonisolated static func loadLatestHealth(
        store: HealthStore,
        calendar: Calendar,
        throughLocalDay today: String
    ) throws -> LatestHealthSummary? {
        guard let todayDate = LocalDay.date(for: today, calendar: calendar),
              let yesterdayDate = calendar.date(byAdding: .day, value: -1, to: todayDate),
              let sleepStartDate = calendar.date(byAdding: .day, value: -2, to: todayDate),
              let bodyHistoryStartDate = calendar.date(byAdding: .day, value: -55, to: todayDate)
        else {
            preconditionFailure("Calendar must support recent local-day arithmetic")
        }
        let yesterday = LocalDay.identifier(for: yesterdayDate, calendar: calendar)
        let sleepStart = LocalDay.identifier(for: sleepStartDate, calendar: calendar)
        let bodyHistoryStart = LocalDay.identifier(for: bodyHistoryStartDate, calendar: calendar)
        let active = try store.observations(
            metric: .activeEnergy,
            fromLocalDay: yesterday,
            throughLocalDay: today
        )
        let sleep = try store.observations(
            metric: .sleep,
            fromLocalDay: sleepStart,
            throughLocalDay: today
        )
        var recentObservations = active
        recentObservations.append(contentsOf: sleep)
        let aggregates = HealthAggregator(
            calendar: calendar,
            preferredSourceBundles: HealthSource.preferredBundles
        ).dailyAggregates(from: recentObservations)
        let bodyMetrics: [HealthMetric] = [
            .bodyMass, .height, .bodyFatPercentage, .bodyMassIndex,
            .leanBodyMass
        ]
        let bodyHistories = try Dictionary(uniqueKeysWithValues: bodyMetrics.map { metric in
            (
                metric,
                try store.observations(
                    metric: metric,
                    fromLocalDay: bodyHistoryStart,
                    throughLocalDay: today
                )
            )
        })
        let latestWeight = bodyHistories[.bodyMass]?.last
        recentObservations.append(contentsOf: bodyHistories.values.compactMap(\.last))
        let bodyComposition = bodyCompositionReadings(histories: bodyHistories)
        let lastSleep = aggregates.last { $0.sleepSeconds != nil }
        let newestSampleAt = recentObservations.reduce(nil as Date?) { latest, observation in
            max(latest ?? observation.endAt, observation.endAt)
        }
        let summary = LatestHealthSummary(
            latestWeightPounds: latestWeight.map { $0.value * 2.204_622_621_8 },
            latestWeightLocalDay: latestWeight?.localDay,
            lastSleepHours: lastSleep?.sleepSeconds.map { $0 / 3_600 },
            lastSleepLocalDay: lastSleep?.localDay,
            activeEnergyTodayKcal: aggregates.first {
                $0.localDay == today
            }?.activeEnergyKilocalories,
            activeEnergyYesterdayKcal: aggregates.first {
                $0.localDay == yesterday
            }?.activeEnergyKilocalories,
            newestSampleAt: newestSampleAt,
            bodyCompositionReadings: bodyComposition,
        )
        let hasData = summary.latestWeightPounds != nil
            || summary.lastSleepHours != nil
            || summary.activeEnergyTodayKcal != nil
            || summary.activeEnergyYesterdayKcal != nil
            || !summary.bodyCompositionReadings.isEmpty
        return hasData ? summary : nil
    }

    private nonisolated static func bodyCompositionReadings(
        histories: [HealthMetric: [HealthObservation]]
    ) -> [BodyCompositionReading] {
        let weight = histories[.bodyMass]?.last
        let bodyFat = histories[.bodyFatPercentage]?.last
        var readings: [BodyCompositionReading] = []
        if let bodyFat {
            readings.append(reading(
                bodyFat,
                history: histories[.bodyFatPercentage] ?? [],
                scale: 100,
                unit: "%"
            ))
        }

        let derivedBMI = weight.flatMap { weight -> BodyCompositionReading? in
            guard let height = histories[.height]?.last, height.value > 0 else { return nil }
            return derivedReading(
                metric: .bodyMassIndex,
                value: weight.value / (height.value * height.value),
                unit: "BMI",
                localDay: weight.localDay
            )
        }
        if let bodyMassIndex = histories[.bodyMassIndex]?.last,
           derivedBMI == nil || bodyMassIndex.localDay >= (derivedBMI?.localDay ?? "") {
            readings.append(reading(
                bodyMassIndex,
                history: histories[.bodyMassIndex] ?? [],
                scale: 1,
                unit: "BMI"
            ))
        } else if let derivedBMI {
            readings.append(derivedBMI)
        }

        let derivedLeanMass = weight.flatMap { weight -> BodyCompositionReading? in
            guard let bodyFat, weight.localDay == bodyFat.localDay else { return nil }
            return derivedReading(
                metric: .leanBodyMass,
                value: weight.value * (1 - bodyFat.value) * 2.204_622_621_8,
                unit: "lb",
                localDay: weight.localDay
            )
        }
        if let leanMass = histories[.leanBodyMass]?.last,
           derivedLeanMass == nil || leanMass.localDay >= (derivedLeanMass?.localDay ?? "") {
            readings.append(massReading(
                leanMass,
                history: histories[.leanBodyMass] ?? []
            ))
        } else if let derivedLeanMass {
            readings.append(derivedLeanMass)
        }
        return readings
    }

    private nonisolated static func massReading(
        _ observation: HealthObservation,
        history: [HealthObservation]
    ) -> BodyCompositionReading {
        reading(observation, history: history, scale: 2.204_622_621_8, unit: "lb")
    }

    private nonisolated static func reading(
        _ observation: HealthObservation,
        history: [HealthObservation],
        scale: Double,
        unit: String
    ) -> BodyCompositionReading {
        let first = history.first
        return BodyCompositionReading(
            metric: observation.metric,
            value: observation.value * scale,
            unit: unit,
            localDay: observation.localDay,
            evidenceKind: observation.evidenceKind,
            sourceBundle: observation.sourceBundle,
            sourceDevice: observation.sourceDevice,
            change: first.flatMap {
                $0.id == observation.id ? nil : (observation.value - $0.value) * scale
            },
            changeStartLocalDay: first.flatMap {
                $0.id == observation.id ? nil : $0.localDay
            },
            sampleCount: history.count
        )
    }

    private nonisolated static func derivedReading(
        metric: HealthMetric,
        value: Double,
        unit: String,
        localDay: String
    ) -> BodyCompositionReading {
        BodyCompositionReading(
            metric: metric,
            value: value,
            unit: unit,
            localDay: localDay,
            evidenceKind: .derived,
            sourceBundle: nil,
            sourceDevice: nil,
            change: nil,
            changeStartLocalDay: nil,
            sampleCount: 1
        )
    }

    private static func macroWindow(
        _ days: [DailyMacroEvidence],
        calendarDays: Int,
        through localDay: String,
        calendar: Calendar,
        proteinTarget: ProteinTarget?
    ) -> MacroWindowSummary {
        guard let endDate = LocalDay.date(for: localDay, calendar: calendar),
              let startDate = calendar.date(
                byAdding: .day,
                value: -(calendarDays - 1),
                to: endDate
              )
        else {
            preconditionFailure("Calendar must support macro window arithmetic")
        }
        let startLocalDay = LocalDay.identifier(for: startDate, calendar: calendar)
        let window = days.filter { $0.localDay >= startLocalDay && $0.localDay <= localDay }
        let proteinDays = window.filter(\.proteinComplete)
        let carbohydrateDays = window.filter(\.carbohydrateComplete)
        let fatDays = window.filter(\.fatComplete)
        let reachedPercent = proteinTarget.flatMap { target -> Double? in
            guard !proteinDays.isEmpty else { return nil }
            let reachedCount = proteinDays.filter {
                ($0.proteinGrams ?? -.infinity) >= target.range.minimumGrams
            }.count
            return Double(reachedCount) / Double(proteinDays.count) * 100
        }
        return MacroWindowSummary(
            calendarDayCount: calendarDays,
            completeDayCount: window.count,
            proteinCompleteDayCount: proteinDays.count,
            carbohydrateCompleteDayCount: carbohydrateDays.count,
            fatCompleteDayCount: fatDays.count,
            averageProteinGrams: average(proteinDays.compactMap(\.proteinGrams)),
            averageCarbohydrateGrams: average(carbohydrateDays.compactMap(\.carbohydrateGrams)),
            averageFatGrams: average(fatDays.compactMap(\.fatGrams)),
            proteinTargetReachedPercent: reachedPercent
        )
    }

    private static func average(_ values: [Double]) -> Double? {
        values.isEmpty ? nil : values.reduce(0, +) / Double(values.count)
    }

    private static func smoothedPoints(
        _ evidence: [WeeklyWeightEvidence],
        trend: WeightTrendResult
    ) -> [SmoothedWeightPoint] {
        guard trend.weeklyChangePounds.isFinite, !evidence.isEmpty else { return [] }
        let grouped = Dictionary(grouping: evidence, by: \.localDay)
            .compactMap { localDay, values -> WeeklyWeightEvidence? in
                guard let dayIndex = values.first?.dayIndex else { return nil }
                let ordered = values.map(\.pounds).sorted()
                let midpoint = ordered.count / 2
                let pounds = ordered.count.isMultiple(of: 2)
                    ? (ordered[midpoint - 1] + ordered[midpoint]) / 2
                    : ordered[midpoint]
                return WeeklyWeightEvidence(
                    localDay: localDay,
                    dayIndex: dayIndex,
                    pounds: pounds
                )
            }
            .sorted { $0.dayIndex < $1.dayIndex }
        let dailySlope = trend.weeklyChangePounds / 7
        let interceptCandidates = grouped.map {
            $0.pounds - dailySlope * Double($0.dayIndex)
        }.sorted()
        let midpoint = interceptCandidates.count / 2
        let intercept = interceptCandidates.count.isMultiple(of: 2)
            ? (interceptCandidates[midpoint - 1] + interceptCandidates[midpoint]) / 2
            : interceptCandidates[midpoint]
        return grouped.map {
            SmoothedWeightPoint(
                localDay: $0.localDay,
                dayIndex: $0.dayIndex,
                pounds: intercept + dailySlope * Double($0.dayIndex)
            )
        }
    }

    private static func textSummary(
        _ points: [SmoothedWeightPoint],
        trend: WeightTrendResult
    ) -> String {
        guard let first = points.first, let last = points.last else {
            return "More weigh-ins are needed before Fond can describe a weight trend."
        }
        let direction: String
        if abs(trend.weeklyChangePounds) < 0.05 {
            direction = "holding steady"
        } else {
            direction = trend.weeklyChangePounds < 0 ? "down" : "up"
        }
        let weeklyMagnitude = abs(trend.weeklyChangePounds)
            .formatted(.number.precision(.fractionLength(1)))
        let firstWeight = first.pounds.formatted(.number.precision(.fractionLength(1)))
        let lastWeight = last.pounds.formatted(.number.precision(.fractionLength(1)))
        return "Smoothed weight moved from \(firstWeight) to \(lastWeight) lb, "
            + "about \(weeklyMagnitude) lb \(direction) per week."
    }

    private static func explanation(for reason: CalibrationReason) -> String {
        switch reason {
        case .adjusted:
            "Fond used at least 14 complete days and an eligible weight trend, "
                + "then capped this weekly change at 100 calories."
        case .belowThreshold:
            "The evidence was eligible, but the estimated change was under 50 calories, so Fond held the target steady."
        case .insufficientCompleteDays:
            "Fond holds the target until there are at least 14 complete days of confirmed intake."
        case .insufficientWeights:
            "Fond holds the target until there are enough weigh-ins to estimate a stable trend."
        case .ineligibleTrend:
            "Fond found enough weigh-ins, but their spacing or variability made the trend ineligible."
        case .anomaly:
            "Fond held the target because the imported evidence needs review."
        }
    }
}
