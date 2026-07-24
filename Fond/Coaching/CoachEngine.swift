import Foundation

struct CoachContext: Equatable, Sendable {
    let target: DailyTarget
    let caloriesLogged: Double
    let sleepSecondsLastNight: Double?
    let sleepBaselineSeconds: Double?
    let trackingCompleteDays: Int
    let isAboveTargetWeightRange: Bool
    let hasFavorableBodyCompositionTrend: Bool
    init(
        target: DailyTarget,
        caloriesLogged: Double,
        sleepSecondsLastNight: Double?,
        sleepBaselineSeconds: Double?,
        trackingCompleteDays: Int,
        isAboveTargetWeightRange: Bool = false,
        hasFavorableBodyCompositionTrend: Bool = false
    ) {
        self.target = target
        self.caloriesLogged = caloriesLogged
        self.sleepSecondsLastNight = sleepSecondsLastNight
        self.sleepBaselineSeconds = sleepBaselineSeconds
        self.trackingCompleteDays = trackingCompleteDays
        self.isAboveTargetWeightRange = isAboveTargetWeightRange
        self.hasFavorableBodyCompositionTrend = hasFavorableBodyCompositionTrend
    }
}

enum CoachMessageCode: String, Codable, Sendable {
    case onTrack
    case expectMoreHunger
    case targetProvisional
    case insufficientTracking
    case targetAdjusted
    case bodyCompositionProgress
}

enum CoachFactKey: String, Codable, Sendable {
    case targetCalories
    case caloriesLogged
    case completeDays
    case sleepHours
    case sleepBaselineHours
    case calibrationChangeCalories
}

enum CoachFactUnit: String, Codable, Sendable {
    case kilocalories
    case days
    case hours
}

struct CoachFact: Codable, Equatable, Sendable {
    let key: CoachFactKey
    let value: Double
    let unit: CoachFactUnit
}

struct CoachMessage: Codable, Equatable, Sendable {
    let code: CoachMessageCode
    let facts: [CoachFact]
}

struct CoachGuidance: Equatable, Sendable {
    let target: DailyTarget
    let messages: [CoachMessage]
}

enum CoachEngine {
    static func guidance(for context: CoachContext) -> CoachGuidance {
        var messages: [CoachMessage] = []

        if context.target.calibrationDecisionID != nil {
            messages.append(CoachMessage(
                code: .targetAdjusted,
                facts: [CoachFact(
                    key: .targetCalories,
                    value: context.target.targetKcal,
                    unit: .kilocalories
                )]
            ))
        } else if context.trackingCompleteDays < 14 {
            messages.append(CoachMessage(
                code: .targetProvisional,
                facts: [CoachFact(
                    key: .targetCalories,
                    value: context.target.targetKcal,
                    unit: .kilocalories
                )]
            ))
            messages.append(CoachMessage(
                code: .insufficientTracking,
                facts: [CoachFact(
                    key: .completeDays,
                    value: Double(context.trackingCompleteDays),
                    unit: .days
                )]
            ))
        } else {
            messages.append(CoachMessage(
                code: .onTrack,
                facts: [
                    CoachFact(
                        key: .targetCalories,
                        value: context.target.targetKcal,
                        unit: .kilocalories
                    ),
                    CoachFact(
                        key: .caloriesLogged,
                        value: context.caloriesLogged,
                        unit: .kilocalories
                    ),
                ]
            ))
        }

        if context.isAboveTargetWeightRange,
           context.hasFavorableBodyCompositionTrend {
            messages.append(CoachMessage(
                code: .bodyCompositionProgress,
                facts: []
            ))
        }

        if let sleep = context.sleepSecondsLastNight,
           let baseline = context.sleepBaselineSeconds,
           sleep.isFinite,
           baseline.isFinite,
           sleep >= 0,
           baseline > 0,
           sleep <= baseline - 3_600 {
            messages.append(CoachMessage(
                code: .expectMoreHunger,
                facts: [
                    CoachFact(key: .sleepHours, value: sleep / 3_600, unit: .hours),
                    CoachFact(key: .sleepBaselineHours, value: baseline / 3_600, unit: .hours),
                ]
            ))
        }

        return CoachGuidance(target: context.target, messages: messages)
    }
}

struct WeeklyWeightEvidence: Equatable, Sendable {
    let localDay: String
    let dayIndex: Int
    let pounds: Double
}

struct DailyMacroEvidence: Equatable, Sendable {
    let localDay: String
    let proteinGrams: Double?
    let carbohydrateGrams: Double?
    let fatGrams: Double?
    let proteinComplete: Bool
    let carbohydrateComplete: Bool
    let fatComplete: Bool
}

struct WeeklyEvidenceSnapshot: Equatable, Sendable {
    let id: UUID
    let capturedAt: Date
    let throughLocalDay: String
    let completeDays: [CalibrationDay]
    let averageTargetKcal: Double?
    let currentMaintenanceKcal: Double?
    let weights: [WeeklyWeightEvidence]
    let futureTargets: [DailyTarget]
    let latestDecision: CalibrationDecision?
    let hasImportAnomaly: Bool
    let averageProteinGrams: Double?
    let averageCarbohydrateGrams: Double?
    let averageFatGrams: Double?
    let macroCoverageComplete: Bool
    let macroDays: [DailyMacroEvidence]

    init(
        id: UUID,
        capturedAt: Date,
        throughLocalDay: String,
        completeDays: [CalibrationDay],
        averageTargetKcal: Double?,
        currentMaintenanceKcal: Double?,
        weights: [WeeklyWeightEvidence],
        futureTargets: [DailyTarget],
        latestDecision: CalibrationDecision?,
        hasImportAnomaly: Bool,
        averageProteinGrams: Double? = nil,
        averageCarbohydrateGrams: Double? = nil,
        averageFatGrams: Double? = nil,
        macroCoverageComplete: Bool = false,
        macroDays: [DailyMacroEvidence] = []
    ) {
        self.id = id
        self.capturedAt = capturedAt
        self.throughLocalDay = throughLocalDay
        self.completeDays = completeDays
        self.averageTargetKcal = averageTargetKcal
        self.currentMaintenanceKcal = currentMaintenanceKcal
        self.weights = weights
        self.futureTargets = futureTargets
        self.latestDecision = latestDecision
        self.hasImportAnomaly = hasImportAnomaly
        self.averageProteinGrams = averageProteinGrams
        self.averageCarbohydrateGrams = averageCarbohydrateGrams
        self.averageFatGrams = averageFatGrams
        self.macroCoverageComplete = macroCoverageComplete
        self.macroDays = macroDays
    }

    var completeDayCount: Int { completeDays.count }
    var weighInCount: Int { Set(weights.map(\.localDay)).count }
    var averageConfirmedIntakeKcal: Double? {
        guard !completeDays.isEmpty else { return nil }
        return completeDays.reduce(0) { $0 + $1.confirmedCalories } / Double(completeDays.count)
    }
}

struct WeeklyReviewResult: Equatable, Sendable {
    let snapshot: WeeklyEvidenceSnapshot
    let trend: WeightTrendResult
    let decision: CalibrationDecision
    let regeneratedTargets: [DailyTarget]
    let persisted: Bool
}

struct WeeklyReviewOrchestrator: Sendable {
    static let reviewInterval: TimeInterval = 7 * 24 * 60 * 60

    let targetStore: TargetStore

    func review(
        through localDay: String,
        decidedAt: Date = .now,
        decisionID: UUID = UUID(),
        snapshotID: UUID = UUID()
    ) throws -> WeeklyReviewResult {
        let snapshot = try targetStore.weeklyEvidenceSnapshot(
            through: localDay,
            capturedAt: decidedAt,
            id: snapshotID
        )
        return try review(snapshot: snapshot, decidedAt: decidedAt, decisionID: decisionID)
    }

    func reviewIfNeeded(
        through localDay: String,
        now: Date = .now,
        decisionID: UUID = UUID(),
        snapshotID: UUID = UUID()
    ) throws -> WeeklyReviewResult? {
        let snapshot = try targetStore.weeklyEvidenceSnapshot(
            through: localDay,
            capturedAt: now,
            id: snapshotID
        )
        if let existing = existingReview(in: snapshot, now: now) {
            return existing
        }
        guard !snapshot.completeDays.isEmpty || !snapshot.weights.isEmpty else { return nil }
        do {
            return try review(snapshot: snapshot, decidedAt: now, decisionID: decisionID)
        } catch WeeklyReviewStoreError.staleEvidenceSnapshot {
            let refreshed = try targetStore.weeklyEvidenceSnapshot(
                through: localDay,
                capturedAt: now,
                id: snapshotID
            )
            guard let existing = existingReview(in: refreshed, now: now) else {
                throw WeeklyReviewStoreError.staleEvidenceSnapshot
            }
            return existing
        }
    }

    private func existingReview(
        in snapshot: WeeklyEvidenceSnapshot,
        now: Date
    ) -> WeeklyReviewResult? {
        guard let latest = snapshot.latestDecision,
              now.timeIntervalSince(latest.decidedAt) >= 0,
              now.timeIntervalSince(latest.decidedAt) < Self.reviewInterval else {
            return nil
        }
        let trend = WeightTrend.fit(snapshot.weights.map {
            WeightPoint(dayIndex: $0.dayIndex, pounds: $0.pounds)
        })
        return WeeklyReviewResult(
            snapshot: snapshot,
            trend: trend,
            decision: latest,
            regeneratedTargets: [],
            persisted: false
        )
    }

    private func review(
        snapshot: WeeklyEvidenceSnapshot,
        decidedAt: Date,
        decisionID: UUID
    ) throws -> WeeklyReviewResult {
        let trend = WeightTrend.fit(snapshot.weights.map {
            WeightPoint(dayIndex: $0.dayIndex, pounds: $0.pounds)
        })
        let decision = CalibrationEngine.decide(
            CalibrationInput(
                averageConfirmedIntakeKcal: snapshot.averageConfirmedIntakeKcal ?? .nan,
                completeDayCount: snapshot.completeDayCount,
                currentMaintenanceKcal: snapshot.currentMaintenanceKcal ?? .nan,
                trend: trend,
                hasImportAnomaly: snapshot.hasImportAnomaly
            ),
            id: decisionID,
            decidedAt: decidedAt,
            evidenceSnapshotID: snapshot.id,
            evidenceThroughLocalDay: snapshot.throughLocalDay
        )
        let regeneratedTargets = decision.appliedChangeKcal == 0
            ? []
            : snapshot.futureTargets.map { TargetEngine.recalibrate($0, with: decision) }
        try targetStore.saveWeeklyReview(
            decision: decision,
            regeneratedTargets: regeneratedTargets,
            after: snapshot.throughLocalDay,
            expectedFutureTargets: snapshot.futureTargets,
            expectedLatestDecisionID: snapshot.latestDecision?.id
        )
        return WeeklyReviewResult(
            snapshot: snapshot,
            trend: trend,
            decision: decision,
            regeneratedTargets: regeneratedTargets,
            persisted: true
        )
    }
}
