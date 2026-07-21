import Foundation
import GRDB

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
