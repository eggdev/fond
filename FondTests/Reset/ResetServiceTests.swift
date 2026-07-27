import Foundation
import GRDB
import XCTest
@testable import Fond

final class ResetServiceTests: XCTestCase {
    func testResetClosesDatabaseDeletesOnlyOwnedFilesClearsSettingsAndKeyInOrder() async throws {
        let fixture = try ResetFixture()
        let log = OperationLog()
        let fileSystem = ResetFileSystem { url in
            log.append("remove:\(url.lastPathComponent)")
            if FileManager.default.fileExists(atPath: url.path) {
                try FileManager.default.removeItem(at: url)
            }
        }
        let settings = RecordingSettingsCleaner(log: log)
        let keyStore = RecordingAppAttestKeyStore(keyID: "key-id", log: log)
        let service = ResetService(
            database: fixture.database,
            databaseURL: fixture.databaseURL,
            imageDirectory: fixture.imageDirectory,
            settingsCleaner: settings,
            appAttestKeyStore: keyStore,
            fileSystem: fileSystem
        )

        try await service.resetAllLocalData()

        XCTAssertFalse(FileManager.default.fileExists(atPath: fixture.databaseURL.path))
        XCTAssertFalse(FileManager.default.fileExists(atPath: fixture.databaseURL.path + "-wal"))
        XCTAssertFalse(FileManager.default.fileExists(atPath: fixture.databaseURL.path + "-shm"))
        XCTAssertFalse(FileManager.default.fileExists(atPath: fixture.imageDirectory.path))
        XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.externalHealthSentinel.path))
        let storedKeyID = try await keyStore.loadKeyId()
        let settingsClearCount = await settings.count()
        XCTAssertNil(storedKeyID)
        XCTAssertEqual(settingsClearCount, 1)
        XCTAssertTrue(databaseIsClosed(fixture.database))

        let operations = log.values
        XCTAssertLessThan(try index(of: "remove:fond.sqlite", in: operations), try index(of: "remove:MealImages", in: operations))
        XCTAssertLessThan(try index(of: "remove:MealImages", in: operations), try index(of: "settings:clear", in: operations))
        XCTAssertLessThan(try index(of: "settings:clear", in: operations), try index(of: "key:delete", in: operations))
    }

    func testEveryOrderedInterruptionIsRetryableIdempotentAndNeverTouchesHealthData() async throws {
        let points = ResetFailurePoint.allCases
        let expectedOrder = [
            "remove:fond.sqlite",
            "remove:fond.sqlite-wal",
            "remove:fond.sqlite-shm",
            "remove:MealImages",
            "settings:clear",
            "key:delete",
        ]

        for point in points {
            let fixture = try ResetFixture()
            XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.databaseURL.path), "\(point)")
            XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.databaseURL.path + "-wal"), "\(point)")
            XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.databaseURL.path + "-shm"), "\(point)")
            XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.imageDirectory.path), "\(point)")
            XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.externalHealthSentinel.path), "\(point)")

            let log = OperationLog()
            let fileFailure = FailOnce(enabled: point.isFileOperation)
            let settings = RecordingSettingsCleaner(log: log, failFirst: point == .settings)
            let keyStore = RecordingAppAttestKeyStore(keyID: "key-id", log: log, failFirst: point == .appAttestKey)
            let service = ResetService(
                database: fixture.database,
                databaseURL: fixture.databaseURL,
                imageDirectory: fixture.imageDirectory,
                settingsCleaner: settings,
                appAttestKeyStore: keyStore,
                fileSystem: ResetFileSystem { url in
                    let operation = "remove:\(url.lastPathComponent)"
                    log.append(operation)
                    if operation == point.operation, fileFailure.consume() {
                        throw CocoaError(.fileWriteUnknown)
                    }
                    if FileManager.default.fileExists(atPath: url.path) {
                        try FileManager.default.removeItem(at: url)
                    }
                }
            )

            await XCTAssertThrowsErrorAsync(try await service.resetAllLocalData())

            let firstAttempt = log.values
            XCTAssertEqual(firstAttempt, Array(expectedOrder.prefix(point.orderIndex + 1)), "\(point)")
            XCTAssertTrue(databaseIsClosed(fixture.database), "\(point)")
            XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.externalHealthSentinel.path), "\(point)")

            try await service.resetAllLocalData()

            let afterRetry = log.values
            let retryOperations = Array(afterRetry.dropFirst(firstAttempt.count))
            XCTAssertEqual(retryOperations, expectedOrder, "\(point)")
            XCTAssertFalse(FileManager.default.fileExists(atPath: fixture.databaseURL.path), "\(point)")
            XCTAssertFalse(FileManager.default.fileExists(atPath: fixture.databaseURL.path + "-wal"), "\(point)")
            XCTAssertFalse(FileManager.default.fileExists(atPath: fixture.databaseURL.path + "-shm"), "\(point)")
            XCTAssertFalse(FileManager.default.fileExists(atPath: fixture.imageDirectory.path), "\(point)")
            XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.externalHealthSentinel.path), "\(point)")
            XCTAssertTrue(databaseIsClosed(fixture.database), "\(point)")
            let settingsWereCleared = await settings.wasCleared()
            let storedKeyID = try await keyStore.loadKeyId()
            XCTAssertTrue(settingsWereCleared, "\(point)")
            XCTAssertNil(storedKeyID, "\(point)")

            try await service.resetAllLocalData()
            XCTAssertEqual(Array(log.values.dropFirst(afterRetry.count)), expectedOrder, "\(point)")
            XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.externalHealthSentinel.path), "\(point)")
            try? FileManager.default.removeItem(at: fixture.root)
        }
    }

    private func index(of value: String, in values: [String]) throws -> Int {
        try XCTUnwrap(values.firstIndex(of: value), "Missing operation \(value): \(values)")
    }
}

final class ImageRetentionPolicyTests: XCTestCase {
    func testDefaultPolicyRetainsConfirmedMealSourceImage() throws {
        let fixture = try ImagePolicyFixture(status: .completed)
        var meal = fixture.meal
        meal.state = .confirmed
        meal.confirmedAt = Date(timeIntervalSince1970: 1_752_797_100)

        let stored = try fixture.store.saveConfirmed(
            meal,
            imagePolicy: .retain,
            imageDirectory: fixture.imageDirectory
        )

        XCTAssertEqual(stored.imageRelativePath, fixture.imageName)
        XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.imageURL.path))
        XCTAssertEqual(try fixture.store.fetchMeal(id: meal.id)?.imageRelativePath, fixture.imageName)
    }

    func testDeleteAfterConfirmationRemovesImageOnlyAfterMealTransactionCommits() throws {
        let fixture = try ImagePolicyFixture(status: .completed)
        var meal = fixture.meal
        meal.state = .confirmed
        meal.confirmedAt = Date(timeIntervalSince1970: 1_752_797_100)
        let commitLog = OperationLog()
        let database = fixture.database
        let mealID = meal.id

        let stored = try fixture.store.saveConfirmed(
            meal,
            imagePolicy: .deleteAfterConfirmation,
            imageDirectory: fixture.imageDirectory,
            fileSystem: MealImageFileSystem { url in
                let committed = try database.writer.read { db in
                    let state = try String.fetchOne(db, sql: "SELECT state FROM meals WHERE id = ?", arguments: [mealID.uuidString])
                    let path = try String.fetchOne(db, sql: "SELECT imageRelativePath FROM meals WHERE id = ?", arguments: [mealID.uuidString])
                    let pendingCount = try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM pendingAnalyses WHERE mealId = ?", arguments: [mealID.uuidString])
                    return state == MealState.confirmed.rawValue && path == nil && pendingCount == 0
                }
                if committed { commitLog.append("committed") }
                try FileManager.default.removeItem(at: url)
            }
        )

        XCTAssertTrue(commitLog.values.contains("committed"))
        XCTAssertNil(stored.imageRelativePath)
        XCTAssertFalse(FileManager.default.fileExists(atPath: fixture.imageURL.path))
        XCTAssertNil(try fixture.store.fetchMeal(id: meal.id)?.imageRelativePath)
    }

    func testFailedConfirmationTransactionNeverDeletesImage() throws {
        let fixture = try ImagePolicyFixture(status: .completed)
        var invalid = fixture.meal
        invalid.state = .confirmed
        invalid.confirmedAt = Date(timeIntervalSince1970: 1_752_797_100)
        let duplicate = invalid.items[0]
        invalid.items.append(duplicate)
        let removalLog = OperationLog()

        XCTAssertThrowsError(try fixture.store.saveConfirmed(
            invalid,
            imagePolicy: .deleteAfterConfirmation,
            imageDirectory: fixture.imageDirectory,
            fileSystem: MealImageFileSystem { _ in removalLog.append("removed") }
        ))

        XCTAssertTrue(removalLog.values.isEmpty)
        XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.imageURL.path))
        XCTAssertEqual(try fixture.store.fetchMeal(id: invalid.id)?.state, .awaitingConfirmation)
    }

    func testDeletePolicyRetainsPendingAndFailedAnalysisImages() throws {
        for status in [PendingAnalysisStatus.pending, .manualRetry] {
            let fixture = try ImagePolicyFixture(status: status)
            var meal = fixture.meal
            meal.state = .confirmed
            meal.confirmedAt = Date(timeIntervalSince1970: 1_752_797_100)

            let stored = try fixture.store.saveConfirmed(
                meal,
                imagePolicy: .deleteAfterConfirmation,
                imageDirectory: fixture.imageDirectory
            )

            XCTAssertEqual(stored.imageRelativePath, fixture.imageName, "status \(status)")
            XCTAssertTrue(FileManager.default.fileExists(atPath: fixture.imageURL.path), "status \(status)")
            XCTAssertEqual(try fixture.store.fetchMeal(id: meal.id)?.imageRelativePath, fixture.imageName)
        }
    }
}

private struct ResetFixture {
    let root: URL
    let databaseURL: URL
    let imageDirectory: URL
    let externalHealthSentinel: URL
    let database: AppDatabase

    init() throws {
        root = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        databaseURL = root.appending(path: "fond.sqlite")
        imageDirectory = root.appending(path: "MealImages", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: imageDirectory, withIntermediateDirectories: true)
        try Data("image".utf8).write(to: imageDirectory.appending(path: "meal.jpeg"))
        externalHealthSentinel = root.appending(path: "healthkit-owned-sentinel")
        try Data("external".utf8).write(to: externalHealthSentinel)
        let pool = try DatabasePool(path: databaseURL.path)
        try Migrations.migrator.migrate(pool)
        database = AppDatabase(writer: pool)
        try MealStore(database: database).saveConfirmed(Meal(
            id: UUID(), consumedAt: .now, localDay: "2025-07-15", mode: .manual, state: .confirmed,
            items: [], calorieRange: nil, imageRelativePath: nil, analysisSchemaVersion: nil, confirmedAt: .now
        ))
    }
}

private struct ImagePolicyFixture {
    let database: AppDatabase
    let store: MealStore
    let imageDirectory: URL
    let imageName = "source.jpeg"
    let imageURL: URL
    let meal: Meal

    init(status: PendingAnalysisStatus) throws {
        database = try AppDatabase.inMemory()
        store = MealStore(database: database)
        imageDirectory = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: imageDirectory, withIntermediateDirectories: true)
        imageURL = imageDirectory.appending(path: imageName)
        try Data("private image".utf8).write(to: imageURL)
        meal = Meal(
            id: UUID(),
            consumedAt: Date(timeIntervalSince1970: 1_752_796_800),
            localDay: "2025-07-15",
            mode: .meal,
            state: .awaitingConfirmation,
            items: [MealItem(
                id: UUID(), name: "Meal", amount: 1, unit: "serving", calories: 500,
                proteinGrams: nil, carbohydrateGrams: nil, fatGrams: nil, confidence: .medium
            )],
            calorieRange: CalorieRange(lower: 450, upper: 550),
            imageRelativePath: imageName,
            analysisSchemaVersion: 2,
            confirmedAt: nil
        )
        try store.saveDraft(meal)
        try database.writer.write { db in
            try db.execute(
                sql: """
                INSERT INTO pendingAnalyses
                    (requestId, mealId, imageRelativePath, mode, createdAt, updatedAt, attemptCount, status)
                VALUES (?, ?, ?, ?, ?, ?, 0, ?)
                """,
                arguments: [
                    UUID().uuidString, meal.id.uuidString, imageName,
                    MealCaptureMode.meal.rawValue, Date(timeIntervalSince1970: 1_752_796_800),
                    Date(timeIntervalSince1970: 1_752_796_800), status.rawValue,
                ]
            )
        }
    }
}

private enum ResetFailurePoint: CaseIterable {
    case database
    case wal
    case shm
    case images
    case settings
    case appAttestKey

    var operation: String {
        switch self {
        case .database: "remove:fond.sqlite"
        case .wal: "remove:fond.sqlite-wal"
        case .shm: "remove:fond.sqlite-shm"
        case .images: "remove:MealImages"
        case .settings: "settings:clear"
        case .appAttestKey: "key:delete"
        }
    }

    var orderIndex: Int {
        Self.allCases.firstIndex(of: self)!
    }

    var isFileOperation: Bool {
        orderIndex < 4
    }
}

private final class FailOnce: @unchecked Sendable {
    private let lock = NSLock()
    private var shouldFail: Bool

    init(enabled: Bool) {
        shouldFail = enabled
    }

    func consume() -> Bool {
        lock.withLock {
            defer { shouldFail = false }
            return shouldFail
        }
    }
}

private final class OperationLog: @unchecked Sendable {
    private let lock = NSLock()
    private var storage: [String] = []
    var values: [String] { lock.withLock { storage } }
    func append(_ value: String) { lock.withLock { storage.append(value) } }
}

private actor RecordingSettingsCleaner: LocalSettingsClearing {
    private let log: OperationLog
    private let failFirst: Bool
    private var didFail = false
    private var cleared = false
    private(set) var clearCount = 0

    init(log: OperationLog, failFirst: Bool = false) {
        self.log = log
        self.failFirst = failFirst
    }

    func clearAll() async throws {
        clearCount += 1
        log.append("settings:clear")
        if failFirst, !didFail {
            didFail = true
            throw CocoaError(.fileWriteUnknown)
        }
        cleared = true
    }

    func count() -> Int { clearCount }
    func wasCleared() -> Bool { cleared }
}

private actor RecordingAppAttestKeyStore: AppAttestKeyStoring {
    private var keyID: String?
    private let log: OperationLog
    private let failFirst: Bool
    private var didFail = false

    init(keyID: String?, log: OperationLog, failFirst: Bool = false) {
        self.keyID = keyID
        self.log = log
        self.failFirst = failFirst
    }

    func loadKeyId() async throws -> String? { keyID }
    func saveKeyId(_ keyId: String) async throws { keyID = keyId }
    func deleteKeyId() async throws {
        log.append("key:delete")
        if failFirst, !didFail {
            didFail = true
            throw CocoaError(.fileWriteUnknown)
        }
        keyID = nil
    }
}


private func XCTAssertThrowsErrorAsync<T>(
    _ expression: @autoclosure () async throws -> T,
    file: StaticString = #filePath,
    line: UInt = #line
) async {
    do {
        _ = try await expression()
        XCTFail("Expected error", file: file, line: line)
    } catch {}
}

private func databaseIsClosed(_ database: AppDatabase) -> Bool {
    do {
        _ = try database.writer.read { db in try Int.fetchOne(db, sql: "SELECT 1") }
        return false
    } catch {
        return true
    }
}
