import Foundation
import GRDB
import XCTest
@testable import Fond

/// Exercises the `v9` migration against a real database holding real rows.
///
/// Migrations run before the UI exists, so a failure here does not degrade a
/// screen — it stops the app from launching. These tests migrate an actual
/// pre-v9 database forward rather than asserting on the schema of a fresh one,
/// because "works on an empty database" is exactly the case that never breaks.
final class HealthSubtypeMigrationTests: XCTestCase {
    private let lastMigrationBeforeSubtype = "v8-nutrition-corrections"

    /// A database as it existed before this change, with observations already in it.
    private func databaseAtVersion8() throws -> DatabaseQueue {
        let queue = try DatabaseQueue()
        try Migrations.migrator.migrate(queue, upTo: lastMigrationBeforeSubtype)
        return queue
    }

    private func insertObservation(
        into queue: DatabaseQueue,
        id: String,
        metric: String,
        value: Double,
        localDay: String
    ) throws {
        try queue.write { db in
            try db.execute(
                sql: """
                INSERT INTO healthObservations
                    (id, metric, startAt, endAt, value, unit, sourceBundle, localDay,
                     sourceDevice, evidenceKind)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                arguments: [
                    id, metric, Date(timeIntervalSince1970: 1_700_000_000),
                    Date(timeIntervalSince1970: 1_700_003_600), value,
                    HealthMetric(rawValue: metric)?.canonicalUnit ?? "count",
                    "com.apple.Health", localDay, "bundle:com.apple.health", "imported"
                ]
            )
        }
    }

    func testExistingObservationsSurviveTheMigrationWithNoSubtype() throws {
        let queue = try databaseAtVersion8()
        try insertObservation(
            into: queue, id: UUID().uuidString, metric: "bodyMass", value: 81.5, localDay: "2026-07-20"
        )
        try insertObservation(
            into: queue, id: UUID().uuidString, metric: "workout", value: 2_700, localDay: "2026-07-21"
        )
        try insertObservation(
            into: queue, id: UUID().uuidString, metric: "sleep", value: 25_200, localDay: "2026-07-22"
        )

        try Migrations.migrator.migrate(queue)

        let rows = try queue.read { db in
            try Row.fetchAll(db, sql: "SELECT metric, value, subtype FROM healthObservations ORDER BY metric")
        }

        XCTAssertEqual(rows.count, 3, "The migration dropped rows.")
        XCTAssertEqual(rows.map { $0["metric"] as String }, ["bodyMass", "sleep", "workout"])
        XCTAssertEqual(rows.map { $0["value"] as Double }, [81.5, 25_200, 2_700])
        for row in rows {
            XCTAssertNil(row["subtype"] as String?, "Pre-migration rows must read back with no subtype.")
        }
    }

    /// Pre-migration rows have to remain readable through the store, not merely
    /// present in the table — a decode that trips on a null subtype would make
    /// every historical observation unreachable.
    func testPreMigrationRowsDecodeThroughTheStore() throws {
        let queue = try databaseAtVersion8()
        let identifier = UUID()
        try insertObservation(
            into: queue,
            id: identifier.uuidString,
            metric: "workout",
            value: 1_800,
            localDay: "2026-07-21"
        )
        try Migrations.migrator.migrate(queue)

        let store = HealthStore(database: AppDatabase(writer: queue))
        let observations = try store.observations(
            metric: .workout,
            fromLocalDay: "2026-07-01",
            throughLocalDay: "2026-07-31"
        )

        XCTAssertEqual(observations.count, 1)
        XCTAssertEqual(observations.first?.id, identifier)
        XCTAssertEqual(observations.first?.value, 1_800)
        XCTAssertNil(observations.first?.subtype)
    }

    func testMigrationIsAdditiveAndLeavesOtherHealthColumnsIntact() throws {
        let queue = try databaseAtVersion8()
        let before = try queue.read { db in try db.columns(in: "healthObservations").map(\.name) }

        try Migrations.migrator.migrate(queue)

        let after = try queue.read { db in try db.columns(in: "healthObservations").map(\.name) }

        XCTAssertTrue(Set(before).isSubset(of: Set(after)), "The migration removed or renamed a column.")
        XCTAssertEqual(Set(after).subtracting(Set(before)), ["subtype"])
    }

    func testSubtypeColumnIsNullableSoOnlyWorkoutsNeedToSetIt() throws {
        let database = try AppDatabase.inMemory()

        let column = try database.writer.read { db in
            try db.columns(in: "healthObservations").first { $0.name == "subtype" }
        }

        let subtype = try XCTUnwrap(column, "v9 did not add the subtype column.")
        XCTAssertFalse(subtype.isNotNull, "subtype must be nullable; every non-workout metric leaves it unset.")
    }

    /// Running the migrator twice is what happens on every launch after the first.
    func testMigratingAnAlreadyMigratedDatabaseIsANoOp() throws {
        let queue = try databaseAtVersion8()
        try Migrations.migrator.migrate(queue)
        let firstPass = try queue.read { db in try db.columns(in: "healthObservations").count }

        try Migrations.migrator.migrate(queue)

        let secondPass = try queue.read { db in try db.columns(in: "healthObservations").count }
        XCTAssertEqual(firstPass, secondPass)
    }
}
