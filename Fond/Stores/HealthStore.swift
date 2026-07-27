import Foundation
import GRDB

enum HealthStoreError: Error, Equatable, Sendable {
    case invalidAnchor
    case invalidObservation
    case invalidStoredObservation
    case metricMismatch
    case nonCanonicalUnit
}

struct HealthStore: Sendable {
    let database: AppDatabase

    func apply(metric: HealthMetric, batch: HealthChangeBatch) throws {
        try database.writer.write { db in
            if !batch.deletedIDs.isEmpty {
                try HealthObservationRecord
                    .filter(Column("metric") == metric.rawValue)
                    .filter(batch.deletedIDs.map(\.uuidString).contains(Column("id")))
                    .deleteAll(db)
            }

            for observation in batch.added {
                guard observation.metric == metric else {
                    throw HealthStoreError.metricMismatch
                }
                try validate(observation)
                try HealthObservationRecord(observation: observation).save(db)
            }

            guard !batch.nextAnchor.isEmpty else {
                throw HealthStoreError.invalidAnchor
            }
            try HealthAnchorRecord(metric: metric.rawValue, archive: batch.nextAnchor).save(db)
        }
    }

    func save(_ observation: HealthObservation) throws {
        try validate(observation)
        try database.writer.write { database in
            try HealthObservationRecord(observation: observation).save(database)
        }
    }

    func observations(
        metric: HealthMetric,
        from start: Date,
        through end: Date
    ) throws -> [HealthObservation] {
        try database.writer.read { db in
            try HealthObservationRecord
                .filter(Column("metric") == metric.rawValue)
                .filter(Column("startAt") >= start)
                .filter(Column("startAt") <= end)
                .order(Column("startAt"), Column("endAt"), Column("id"))
                .fetchAll(db)
                .map { try $0.domainObservation() }
        }
    }
    static func observations(
        in database: Database,
        metric: HealthMetric,
        fromLocalDay: String,
        throughLocalDay: String
    ) throws -> [HealthObservation] {
        try HealthObservationRecord
            .filter(Column("metric") == metric.rawValue)
            .filter(Column("localDay") >= fromLocalDay)
            .filter(Column("localDay") <= throughLocalDay)
            .order(Column("localDay"), Column("startAt"), Column("endAt"), Column("id"))
            .fetchAll(database)
            .map { try $0.domainObservation() }
    }

    func observations(
        metric: HealthMetric,
        fromLocalDay: String,
        throughLocalDay: String
    ) throws -> [HealthObservation] {
        try database.writer.read { database in
            try Self.observations(
                in: database,
                metric: metric,
                fromLocalDay: fromLocalDay,
                throughLocalDay: throughLocalDay
            )
        }
    }

    func hasObservations(metric: HealthMetric) throws -> Bool {
        try database.writer.read { database in
            try !HealthObservationRecord
                .filter(Column("metric") == metric.rawValue)
                .isEmpty(database)
        }
    }

    func latestObservation(metric: HealthMetric) throws -> HealthObservation? {
        try database.writer.read { database in
            try HealthObservationRecord
                .filter(Column("metric") == metric.rawValue)
                .order(
                    Column("endAt").desc,
                    Column("startAt").desc,
                    Column("id").desc
                )
                .fetchOne(database)?
                .domainObservation()
        }
    }

    func anchor(for metric: HealthMetric) throws -> Data? {
        try database.writer.read { db in
            try HealthAnchorRecord.fetchOne(db, key: metric.rawValue)?.archive
        }
    }

    func clearAnchor(for metric: HealthMetric) throws {
        try database.writer.write { db in
            _ = try HealthAnchorRecord.deleteOne(db, key: metric.rawValue)
        }
    }

    private func validate(_ observation: HealthObservation) throws {
        guard observation.canonicalUnit == observation.metric.canonicalUnit else {
            throw HealthStoreError.nonCanonicalUnit
        }
        guard
            observation.value.isFinite,
            observation.value >= 0,
            observation.endAt >= observation.startAt,
            !observation.sourceBundle.isEmpty,
            !observation.sourceDevice.isEmpty,
            isLocalDay(observation.localDay)
        else {
            throw HealthStoreError.invalidObservation
        }
        if observation.metric == .bodyFatPercentage, observation.value > 1 {
            throw HealthStoreError.invalidObservation
        }
    }

    private func isLocalDay(_ value: String) -> Bool {
        guard value.utf8.count == 10 else { return false }
        for (index, byte) in value.utf8.enumerated() {
            switch index {
            case 4, 7:
                guard byte == 45 else { return false }
            default:
                guard (48...57).contains(byte) else { return false }
            }
        }
        return true
    }
}

private struct HealthObservationRecord: Codable, FetchableRecord, PersistableRecord, Sendable {
    static let databaseTableName = "healthObservations"

    let id: String
    let metric: String
    let startAt: Date
    let endAt: Date
    let value: Double
    let unit: String
    let sourceBundle: String
    let sourceDevice: String
    let localDay: String
    let evidenceKind: String
    let subtype: String?

    init(observation: HealthObservation) {
        id = observation.id.uuidString
        metric = observation.metric.rawValue
        startAt = observation.startAt
        endAt = observation.endAt
        value = observation.value
        unit = observation.canonicalUnit
        sourceBundle = observation.sourceBundle
        sourceDevice = observation.sourceDevice
        localDay = observation.localDay
        evidenceKind = observation.evidenceKind.rawValue
        subtype = observation.subtype
    }

    func domainObservation() throws -> HealthObservation {
        guard
            let id = UUID(uuidString: id),
            let metric = HealthMetric(rawValue: metric),
            let evidenceKind = HealthEvidenceKind(rawValue: evidenceKind)
        else {
            throw HealthStoreError.invalidStoredObservation
        }
        return HealthObservation(
            id: id,
            metric: metric,
            startAt: startAt,
            endAt: endAt,
            value: value,
            canonicalUnit: unit,
            sourceBundle: sourceBundle,
            sourceDevice: sourceDevice.isEmpty ? nil : sourceDevice,
            localDay: localDay,
            evidenceKind: evidenceKind,
            subtype: subtype
        )
    }
}

private struct HealthAnchorRecord: Codable, FetchableRecord, PersistableRecord, Sendable {
    static let databaseTableName = "healthSyncAnchors"

    let metric: String
    let archive: Data
}
