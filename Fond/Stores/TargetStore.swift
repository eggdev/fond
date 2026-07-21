import Foundation
import GRDB

enum WeeklyReviewStoreError: Error, Equatable, Sendable {
    case historicalTargetMutation
    case staleEvidenceSnapshot
}

struct TargetStore: Sendable {
    let database: AppDatabase

    func save(_ target: DailyTarget) throws {
        let payload = try JSONEncoder().encode(target)
        try database.writer.write { db in
            try DailyTargetRecord(
                localDay: target.localDay,
                payload: payload,
                calculationVersion: target.calculationVersion
            ).save(db)
        }
    }

    func target(on localDay: String) throws -> DailyTarget? {
        let payload = try database.writer.read { db in
            try DailyTargetRecord.fetchOne(db, key: localDay)?.payload
        }
        guard let payload else {
            return nil
        }
        return try JSONDecoder().decode(DailyTarget.self, from: payload)
    }

    func save(_ decision: CalibrationDecision) throws {
        let payload = try JSONEncoder().encode(decision)
        try database.writer.write { db in
            try CalibrationDecisionRecord(
                id: decision.id.uuidString,
                decidedAt: decision.decidedAt,
                payload: payload,
                calculationVersion: decision.calculationVersion
            ).save(db)
        }
    }

    func calibrationHistory() throws -> [CalibrationDecision] {
        let payloads = try database.writer.read { db in
            try CalibrationDecisionRecord
                .order(Column("decidedAt").desc, Column("id").desc)
                .fetchAll(db)
                .map(\.payload)
        }
        return try payloads.map { try JSONDecoder().decode(CalibrationDecision.self, from: $0) }
    }

    func weeklyEvidenceSnapshot(
        through localDay: String,
        capturedAt: Date = .now,
        id: UUID = UUID()
    ) throws -> WeeklyEvidenceSnapshot {
        try database.writer.read { db in
            let decoder = JSONDecoder()
            let completeRows = try Row.fetchAll(
                db,
                sql: """
                SELECT dayCompleteness.localDay AS localDay,
                       COALESCE(SUM(mealItems.calories), 0) AS confirmedCalories,
                       dailyTargets.payload AS targetPayload
                FROM dayCompleteness
                LEFT JOIN meals
                  ON meals.localDay = dayCompleteness.localDay
                 AND meals.state = ?
                LEFT JOIN mealItems ON mealItems.mealId = meals.id
                LEFT JOIN dailyTargets ON dailyTargets.localDay = dayCompleteness.localDay
                WHERE dayCompleteness.isComplete = 1
                  AND dayCompleteness.localDay <= ?
                GROUP BY dayCompleteness.localDay, dailyTargets.payload
                ORDER BY dayCompleteness.localDay DESC
                LIMIT 28
                """,
                arguments: [MealState.confirmed.rawValue, localDay]
            ).reversed()
            let completeDays = completeRows.map { row in
                CalibrationDay(
                    localDay: row["localDay"],
                    confirmedCalories: row["confirmedCalories"]
                )
            }
            let targetValues = try completeRows.compactMap { row -> Double? in
                guard let payload: Data = row["targetPayload"] else { return nil }
                return try decoder.decode(DailyTarget.self, from: payload).targetKcal
            }
            let averageTarget = targetValues.isEmpty
                ? nil
                : targetValues.reduce(0, +) / Double(targetValues.count)

            let weightRows = try Row.fetchAll(
                db,
                sql: """
                SELECT localDay, value
                FROM healthObservations
                WHERE metric = ?
                  AND localDay BETWEEN date(?, '-27 days') AND ?
                ORDER BY localDay, startAt, id
                """,
                arguments: [HealthMetric.bodyMass.rawValue, localDay, localDay]
            )
            let firstWeightDay: String? = weightRows.first?["localDay"]
            let weights = weightRows.map { row -> WeeklyWeightEvidence in
                let weightDay: String = row["localDay"]
                let kilograms: Double = row["value"]
                return WeeklyWeightEvidence(
                    localDay: weightDay,
                    dayIndex: Self.dayDistance(from: firstWeightDay ?? weightDay, to: weightDay),
                    pounds: kilograms * 2.204_622_621_8
                )
            }

            let currentTargetPayload = try Data.fetchOne(
                db,
                sql: """
                SELECT payload
                FROM dailyTargets
                WHERE localDay <= ?
                ORDER BY localDay DESC
                LIMIT 1
                """,
                arguments: [localDay]
            )
            let currentTarget = try currentTargetPayload.map {
                try decoder.decode(DailyTarget.self, from: $0)
            }
            let futureTargets = try Data.fetchAll(
                db,
                sql: """
                SELECT payload
                FROM dailyTargets
                WHERE localDay > ?
                ORDER BY localDay
                """,
                arguments: [localDay]
            ).map { try decoder.decode(DailyTarget.self, from: $0) }
            let latestDecisionPayload = try Data.fetchOne(
                db,
                sql: """
                SELECT payload
                FROM calibrationDecisions
                ORDER BY decidedAt DESC, id DESC
                LIMIT 1
                """
            )
            let latestDecision = try latestDecisionPayload.map {
                try decoder.decode(CalibrationDecision.self, from: $0)
            }

            return WeeklyEvidenceSnapshot(
                id: id,
                capturedAt: capturedAt,
                throughLocalDay: localDay,
                completeDays: completeDays,
                averageTargetKcal: averageTarget,
                currentMaintenanceKcal: currentTarget?.maintenanceKcal,
                weights: weights,
                futureTargets: futureTargets,
                latestDecision: latestDecision,
                hasImportAnomaly: false
            )
        }
    }

    func saveWeeklyReview(
        decision: CalibrationDecision,
        regeneratedTargets: [DailyTarget],
        after localDay: String,
        expectedLatestDecisionID: UUID? = nil
    ) throws {
        try database.writer.write { db in
            let latestDecisionID = try String.fetchOne(
                db,
                sql: """
                SELECT id
                FROM calibrationDecisions
                ORDER BY decidedAt DESC, id DESC
                LIMIT 1
                """
            )
            guard latestDecisionID == expectedLatestDecisionID?.uuidString else {
                throw WeeklyReviewStoreError.staleEvidenceSnapshot
            }
            guard regeneratedTargets.allSatisfy({ $0.localDay > localDay }) else {
                throw WeeklyReviewStoreError.historicalTargetMutation
            }
            try CalibrationDecisionRecord(
                id: decision.id.uuidString,
                decidedAt: decision.decidedAt,
                payload: JSONEncoder().encode(decision),
                calculationVersion: decision.calculationVersion
            ).insert(db)
            for target in regeneratedTargets {
                try DailyTargetRecord(
                    localDay: target.localDay,
                    payload: JSONEncoder().encode(target),
                    calculationVersion: target.calculationVersion
                ).save(db)
            }
        }
    }

    private static func dayDistance(from start: String, to end: String) -> Int {
        let calendar = Calendar(identifier: .gregorian)
        func date(_ localDay: String) -> Date? {
            let parts = localDay.split(separator: "-").compactMap { Int($0) }
            guard parts.count == 3 else { return nil }
            return calendar.date(from: DateComponents(
                calendar: calendar,
                timeZone: TimeZone(secondsFromGMT: 0),
                year: parts[0],
                month: parts[1],
                day: parts[2]
            ))
        }
        guard let startDate = date(start), let endDate = date(end) else { return 0 }
        return calendar.dateComponents([.day], from: startDate, to: endDate).day ?? 0
    }
}

private struct DailyTargetRecord: Codable, FetchableRecord, PersistableRecord, Sendable {
    static let databaseTableName = "dailyTargets"

    let localDay: String
    let payload: Data
    let calculationVersion: Int
}

private struct CalibrationDecisionRecord: Codable, FetchableRecord, PersistableRecord, Sendable {
    static let databaseTableName = "calibrationDecisions"

    let id: String
    let decidedAt: Date
    let payload: Data
    let calculationVersion: Int
}
