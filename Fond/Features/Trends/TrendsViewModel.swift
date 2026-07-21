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

struct TrendsSummary: Equatable, Sendable {
    let smoothedWeightPounds: Double?
    let averageConfirmedIntakeKcal: Double
    let averageTargetKcal: Double
    let estimatedDailyDeficitKcal: Double?
    let completeDayCount: Int
    let weighInCount: Int
    let eligibility: TrendsEligibility
    let adjustmentReason: CalibrationReason
    let appliedChangeKcal: Double
    let adjustmentExplanation: String
    let textualWeightSummary: String
    let weightPoints: [SmoothedWeightPoint]
}

@MainActor
@Observable
final class TrendsViewModel {
    private(set) var summary: TrendsSummary?
    private(set) var emptyReason: TrendsEmptyReason?
    private(set) var errorMessage: String?
    private(set) var isLoading = false

    private let targetStore: TargetStore
    private let throughLocalDay: String
    private let now: @Sendable () -> Date

    init(
        targetStore: TargetStore,
        throughLocalDay: String = LocalDay.identifier(),
        now: @escaping @Sendable () -> Date = { .now }
    ) {
        self.targetStore = targetStore
        self.throughLocalDay = throughLocalDay
        self.now = now
    }

    func load() async {
        isLoading = true
        defer { isLoading = false }
        let store = targetStore
        let day = throughLocalDay
        let currentDate = now()
        do {
            let result = try await Task.detached {
                try WeeklyReviewOrchestrator(targetStore: store).reviewIfNeeded(
                    through: day,
                    now: currentDate
                )
            }.value
            apply(result)
        } catch {
            errorMessage = "Trends couldn’t refresh. Your saved records are still on this device."
        }
    }

    private func apply(_ result: WeeklyReviewResult?) {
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
        return "Smoothed weight moved from \(first.pounds.formatted(.number.precision(.fractionLength(1)))) to \(last.pounds.formatted(.number.precision(.fractionLength(1)))) lb, about \(weeklyMagnitude.formatted(.number.precision(.fractionLength(1)))) lb \(direction) per week."
    }

    private static func explanation(for reason: CalibrationReason) -> String {
        switch reason {
        case .adjusted:
            "Fond used at least 14 complete days and an eligible weight trend, then capped this weekly change at 100 calories."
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
