import Foundation
import GRDB
import XCTest
@testable import Fond

final class QuickLogPolicyMigrationTests: XCTestCase {
    private let previousMigration = "v10-nutrient-basis"

    func testMigrationDefaultsEveryLegacyStateWithoutChangingExistingFields() throws {
        let queue = try DatabaseQueue()
        try Migrations.migrator.migrate(queue, upTo: previousMigration)
        let baseDate = Date(timeIntervalSince1970: 1_700_000_000)
        let statuses: [(PendingAnalysisStatus, Date?, String?, String?, Date?, Data?, String?)] = [
            (.pending, baseDate.addingTimeInterval(60), "network", nil, nil, nil, nil),
            (.processing, nil, nil, "lease-processing", baseDate.addingTimeInterval(600), nil, nil),
            (.manualRetry, nil, "server-500", nil, nil, nil, nil),
            (.completed, nil, nil, nil, nil, Data([0x01, 0x02, 0x03]), "fingerprint"),
        ]

        var expectedRows: [LegacyPendingRow] = []
        try queue.write { db in
            for (index, values) in statuses.enumerated() {
                let mealID = UUID().uuidString
                let requestID = UUID().uuidString
                let createdAt = baseDate.addingTimeInterval(Double(index))
                let updatedAt = baseDate.addingTimeInterval(Double(index + 10))
                try insertMeal(id: mealID, at: createdAt, into: db)
                try db.execute(
                    sql: """
                    INSERT INTO pendingAnalyses (
                        requestId, mealId, imageRelativePath, mode, hints, createdAt, updatedAt,
                        attemptCount, nextAttemptAt, lastErrorCode, status,
                        leaseToken, leaseExpiresAt, resultPayload, responseFingerprint
                    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    arguments: [
                        requestID,
                        mealID,
                        MealCaptureMode.meal.rawValue,
                        "legacy text \(index)",
                        createdAt,
                        updatedAt,
                        index + 1,
                        values.1,
                        values.2,
                        values.0.rawValue,
                        values.3,
                        values.4,
                        values.5,
                        values.6,
                    ]
                )
                expectedRows.append(LegacyPendingRow(
                    requestID: requestID,
                    mealID: mealID,
                    imageRelativePath: nil,
                    mode: MealCaptureMode.meal.rawValue,
                    hints: "legacy text \(index)",
                    createdAt: createdAt,
                    updatedAt: updatedAt,
                    attemptCount: index + 1,
                    nextAttemptAt: values.1,
                    lastErrorCode: values.2,
                    status: values.0.rawValue,
                    leaseToken: values.3,
                    leaseExpiresAt: values.4,
                    resultPayload: values.5,
                    responseFingerprint: values.6
                ))
            }
        }

        try Migrations.migrator.migrate(queue)

        let migrated = try queue.read { db in
            try Row.fetchAll(
                db,
                sql: "SELECT * FROM pendingAnalyses ORDER BY createdAt"
            ).map(LegacyPendingRow.init(row:))
        }
        XCTAssertEqual(migrated, expectedRows)
        let policies = try queue.read { db in
            try String.fetchAll(
                db,
                sql: "SELECT confirmationPolicy FROM pendingAnalyses ORDER BY createdAt"
            )
        }
        XCTAssertEqual(
            policies,
            Array(repeating: PendingAnalysisConfirmationPolicy.confirmationRequired.rawValue, count: statuses.count)
        )
    }

    func testPolicyIsNonNullConstrainedAndDefaultsToConfirmationRequired() throws {
        let queue = try DatabaseQueue()
        try Migrations.migrator.migrate(queue)
        let now = Date(timeIntervalSince1970: 1_700_000_000)

        let defaultedPolicy = try queue.write { db -> String in
            let mealID = UUID().uuidString
            try insertMeal(id: mealID, at: now, into: db)
            try insertPending(
                requestID: UUID().uuidString,
                mealID: mealID,
                at: now,
                into: db
            )
            return try XCTUnwrap(String.fetchOne(
                db,
                sql: "SELECT confirmationPolicy FROM pendingAnalyses WHERE mealId = ?",
                arguments: [mealID]
            ))
        }
        XCTAssertEqual(defaultedPolicy, PendingAnalysisConfirmationPolicy.confirmationRequired.rawValue)

        let policyColumn = try queue.read { db in
            try Row.fetchAll(db, sql: "PRAGMA table_info(pendingAnalyses)")
                .first { ($0["name"] as String) == "confirmationPolicy" }
        }
        let column = try XCTUnwrap(policyColumn)
        XCTAssertEqual(column["notnull"] as Int, 1)
        XCTAssertEqual(
            (column["dflt_value"] as String?).map { $0.trimmingCharacters(in: CharacterSet(charactersIn: "'\"")) },
            PendingAnalysisConfirmationPolicy.confirmationRequired.rawValue
        )

        for policy in [nil, "futurePolicy", "auto-confirm"] as [String?] {
            XCTAssertThrowsError(try queue.write { db in
                let mealID = UUID().uuidString
                try insertMeal(id: mealID, at: now, into: db)
                try db.execute(
                    sql: """
                    INSERT INTO pendingAnalyses (
                        requestId, mealId, imageRelativePath, mode, hints, createdAt, updatedAt,
                        attemptCount, nextAttemptAt, lastErrorCode, status,
                        leaseToken, leaseExpiresAt, resultPayload, responseFingerprint,
                        confirmationPolicy
                    ) VALUES (?, ?, NULL, ?, ?, ?, ?, 0, ?, NULL, ?, NULL, NULL, NULL, NULL, ?)
                    """,
                    arguments: [
                        UUID().uuidString,
                        mealID,
                        MealCaptureMode.meal.rawValue,
                        "legacy text",
                        now,
                        now,
                        now,
                        PendingAnalysisStatus.pending.rawValue,
                        policy,
                    ]
                )
            })
        }
    }

    func testMigrationIndexesQuickLogSchedulingAndLifecycleAccessPaths() throws {
        let queue = try DatabaseQueue()
        try Migrations.migrator.migrate(queue)

        let indexes = try queue.read { db in
            try Set(String.fetchAll(
                db,
                sql: """
                SELECT name
                FROM sqlite_master
                WHERE type = 'index' AND tbl_name = 'pendingAnalyses'
                """
            ))
        }

        XCTAssertTrue(indexes.contains("pendingAnalyses_schedulerRetry"))
        XCTAssertTrue(indexes.contains("pendingAnalyses_schedulerLease"))
        XCTAssertTrue(indexes.contains("pendingAnalyses_quickLogLifecycle"))
        XCTAssertTrue(indexes.contains("pendingAnalyses_legacyRecovery"))
    }

    private func insertMeal(id: String, at date: Date, into db: Database) throws {
        try db.execute(
            sql: """
            INSERT INTO meals (id, consumedAt, localDay, mode, state)
            VALUES (?, ?, ?, ?, ?)
            """,
            arguments: [
                id,
                date,
                LocalDay.identifier(for: date),
                MealCaptureMode.meal.rawValue,
                MealState.pendingAnalysis.rawValue,
            ]
        )
    }

    private func insertPending(
        requestID: String,
        mealID: String,
        at date: Date,
        into db: Database
    ) throws {
        try db.execute(
            sql: """
            INSERT INTO pendingAnalyses (
                requestId, mealId, imageRelativePath, mode, hints, createdAt, updatedAt,
                attemptCount, nextAttemptAt, lastErrorCode, status,
                leaseToken, leaseExpiresAt, resultPayload, responseFingerprint
            ) VALUES (?, ?, NULL, ?, ?, ?, ?, 0, ?, NULL, ?, NULL, NULL, NULL, NULL)
            """,
            arguments: [
                requestID,
                mealID,
                MealCaptureMode.meal.rawValue,
                "legacy text",
                date,
                date,
                date,
                PendingAnalysisStatus.pending.rawValue,
            ]
        )
    }
}

private struct LegacyPendingRow: Equatable {
    let requestID: String
    let mealID: String
    let imageRelativePath: String?
    let mode: String
    let hints: String?
    let createdAt: Date
    let updatedAt: Date
    let attemptCount: Int
    let nextAttemptAt: Date?
    let lastErrorCode: String?
    let status: String
    let leaseToken: String?
    let leaseExpiresAt: Date?
    let resultPayload: Data?
    let responseFingerprint: String?

    init(
        requestID: String,
        mealID: String,
        imageRelativePath: String?,
        mode: String,
        hints: String?,
        createdAt: Date,
        updatedAt: Date,
        attemptCount: Int,
        nextAttemptAt: Date?,
        lastErrorCode: String?,
        status: String,
        leaseToken: String?,
        leaseExpiresAt: Date?,
        resultPayload: Data?,
        responseFingerprint: String?
    ) {
        self.requestID = requestID
        self.mealID = mealID
        self.imageRelativePath = imageRelativePath
        self.mode = mode
        self.hints = hints
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.attemptCount = attemptCount
        self.nextAttemptAt = nextAttemptAt
        self.lastErrorCode = lastErrorCode
        self.status = status
        self.leaseToken = leaseToken
        self.leaseExpiresAt = leaseExpiresAt
        self.resultPayload = resultPayload
        self.responseFingerprint = responseFingerprint
    }

    init(row: Row) {
        self.init(
            requestID: row["requestId"],
            mealID: row["mealId"],
            imageRelativePath: row["imageRelativePath"],
            mode: row["mode"],
            hints: row["hints"],
            createdAt: row["createdAt"],
            updatedAt: row["updatedAt"],
            attemptCount: row["attemptCount"],
            nextAttemptAt: row["nextAttemptAt"],
            lastErrorCode: row["lastErrorCode"],
            status: row["status"],
            leaseToken: row["leaseToken"],
            leaseExpiresAt: row["leaseExpiresAt"],
            resultPayload: row["resultPayload"],
            responseFingerprint: row["responseFingerprint"]
        )
    }
}
