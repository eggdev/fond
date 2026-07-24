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

    func refreshTarget(
        onOrBefore localDay: String,
        update: @Sendable (DailyTarget) -> DailyTarget
    ) throws -> DailyTarget? {
        try database.writer.write { database in
            let payload = try Data.fetchOne(
                database,
                sql: """
                SELECT payload
                FROM dailyTargets
                WHERE localDay <= ?
                ORDER BY localDay DESC
                LIMIT 1
                """,
                arguments: [localDay]
            )
            guard let payload else { return nil }
            let base = try JSONDecoder().decode(DailyTarget.self, from: payload)
            let refreshed = update(base)
            precondition(refreshed.localDay == localDay)
            try DailyTargetRecord(
                localDay: refreshed.localDay,
                payload: try JSONEncoder().encode(refreshed),
                calculationVersion: refreshed.calculationVersion
            ).save(database)
            return refreshed
        }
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
                       SUM(mealItems.proteinGrams) AS confirmedProteinGrams,
                       SUM(mealItems.carbohydrateGrams) AS confirmedCarbohydrateGrams,
                       SUM(mealItems.fatGrams) AS confirmedFatGrams,
                       COUNT(mealItems.id) AS itemCount,
                       COUNT(mealItems.proteinGrams) AS proteinCount,
                       COUNT(mealItems.carbohydrateGrams) AS carbohydrateCount,
                       COUNT(mealItems.fatGrams) AS fatCount,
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
            let macroRows = try Row.fetchAll(
                db,
                sql: """
                SELECT dayCompleteness.localDay AS localDay,
                       SUM(mealItems.proteinGrams) AS confirmedProteinGrams,
                       SUM(mealItems.carbohydrateGrams) AS confirmedCarbohydrateGrams,
                       SUM(mealItems.fatGrams) AS confirmedFatGrams,
                       COUNT(mealItems.id) AS itemCount,
                       COUNT(mealItems.proteinGrams) AS proteinCount,
                       COUNT(mealItems.carbohydrateGrams) AS carbohydrateCount,
                       COUNT(mealItems.fatGrams) AS fatCount
                FROM dayCompleteness
                LEFT JOIN meals
                  ON meals.localDay = dayCompleteness.localDay
                 AND meals.state = ?
                LEFT JOIN mealItems ON mealItems.mealId = meals.id
                WHERE dayCompleteness.isComplete = 1
                  AND dayCompleteness.localDay BETWEEN date(?, '-29 days') AND ?
                GROUP BY dayCompleteness.localDay
                ORDER BY dayCompleteness.localDay
                """,
                arguments: [MealState.confirmed.rawValue, localDay, localDay]
            )
            let macroDays = macroRows.map { row -> DailyMacroEvidence in
                let itemCount: Int = row["itemCount"]
                let proteinCount: Int = row["proteinCount"]
                let carbohydrateCount: Int = row["carbohydrateCount"]
                let fatCount: Int = row["fatCount"]
                let proteinComplete = itemCount > 0 && proteinCount == itemCount
                let carbohydrateComplete = itemCount > 0 && carbohydrateCount == itemCount
                let fatComplete = itemCount > 0 && fatCount == itemCount
                return DailyMacroEvidence(
                    localDay: row["localDay"],
                    proteinGrams: proteinComplete ? row["confirmedProteinGrams"] : nil,
                    carbohydrateGrams: carbohydrateComplete
                        ? row["confirmedCarbohydrateGrams"]
                        : nil,
                    fatGrams: fatComplete ? row["confirmedFatGrams"] : nil,
                    proteinComplete: proteinComplete,
                    carbohydrateComplete: carbohydrateComplete,
                    fatComplete: fatComplete
                )
            }
            let proteinTotals = macroDays.compactMap(\.proteinGrams)
            let carbohydrateTotals = macroDays.compactMap(\.carbohydrateGrams)
            let fatTotals = macroDays.compactMap(\.fatGrams)
            let averageProtein = Self.average(proteinTotals)
            let averageCarbohydrate = Self.average(carbohydrateTotals)
            let averageFat = Self.average(fatTotals)
            let macroCoverageComplete = !macroDays.isEmpty
                && macroDays.allSatisfy {
                    $0.proteinComplete
                        && $0.carbohydrateComplete
                        && $0.fatComplete
                }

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
                hasImportAnomaly: false,
                averageProteinGrams: averageProtein,
                averageCarbohydrateGrams: averageCarbohydrate,
                averageFatGrams: averageFat,
                macroCoverageComplete: macroCoverageComplete,
                macroDays: macroDays
            )
        }
    }

    func saveWeeklyReview(
        decision: CalibrationDecision,
        regeneratedTargets: [DailyTarget],
        after localDay: String,
        expectedFutureTargets: [DailyTarget],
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
            let currentFutureTargets = try Data.fetchAll(
                db,
                sql: """
                SELECT payload
                FROM dailyTargets
                WHERE localDay > ?
                ORDER BY localDay
                """,
                arguments: [localDay]
            ).map { try JSONDecoder().decode(DailyTarget.self, from: $0) }
            guard currentFutureTargets == expectedFutureTargets else {
                throw WeeklyReviewStoreError.staleEvidenceSnapshot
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

    private static func average(_ values: [Double]) -> Double? {
        values.isEmpty ? nil : values.reduce(0, +) / Double(values.count)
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
