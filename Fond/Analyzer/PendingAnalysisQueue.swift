import CryptoKit
import Foundation
import GRDB

enum PendingAnalysisStatus: String, Codable, Equatable, Sendable {
    case pending
    case processing
    case manualRetry
    case completed
}

struct PendingAnalysisSnapshot: Equatable, Sendable {
    let requestID: UUID
    let mealID: UUID
    let imageRelativePath: String?
    let mode: MealCaptureMode
    let hints: String?
    let createdAt: Date
    let updatedAt: Date
    let attemptCount: Int
    let nextAttemptAt: Date?
    let lastErrorCode: String?
    let status: PendingAnalysisStatus
    let result: AnalyzerResult?
}

enum PendingAnalysisQueueError: Error, Equatable, Sendable {
    case unsupportedMode
    case imageOutsideQueueDirectory
    case invalidImage
    case invalidHints
    case duplicateMeal
    case invalidDurableState
}

actor PendingAnalysisQueue {
    private static let retryDelays: [TimeInterval] = [60, 5 * 60, 30 * 60]
    private static let leaseDuration: TimeInterval = 10 * 60

    private let database: AppDatabase
    private let analyzer: any MealAnalyzing
    private let imageDirectory: URL
    private let fixedNow: Date?

    init(
        database: AppDatabase,
        analyzer: any MealAnalyzing,
        imageDirectory: URL,
        fixedNow: Date? = nil
    ) {
        self.database = database
        self.analyzer = analyzer
        self.imageDirectory = imageDirectory.standardizedFileURL
        self.fixedNow = fixedNow
    }

    func enqueue(
        mealID: UUID,
        imageURL: URL,
        mode: MealCaptureMode,
        hints: String?
    ) async throws -> UUID {
        guard mode == .meal || mode == .nutritionLabel else {
            throw PendingAnalysisQueueError.unsupportedMode
        }
        let relativePath = try relativeImagePath(for: imageURL)
        let imageData = try Data(contentsOf: imageURL)
        guard imageData.count <= ImageProcessor.maximumImageBytes,
              ImageProcessor.hasJPEGMagic(imageData) else {
            throw PendingAnalysisQueueError.invalidImage
        }

        do {
            return try await enqueue(
                mealID: mealID,
                imageRelativePath: relativePath,
                mode: mode,
                hints: hints
            )
        } catch {
            removeImageIfUnreferenced(at: imageURL, relativePath: relativePath)
            throw error
        }
    }

    func enqueue(
        mealID: UUID,
        processedJPEG: Data,
        mode: MealCaptureMode,
        hints: String?
    ) async throws -> UUID {
        let imageURL = try ImageProcessor.writeAtomically(
            processedJPEG,
            mealID: mealID,
            directory: imageDirectory
        )
        return try await enqueue(
            mealID: mealID,
            imageURL: imageURL,
            mode: mode,
            hints: hints
        )
    }

    func enqueueText(mealID: UUID, hints: String) async throws -> UUID {
        let normalizedHints = hints.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !normalizedHints.isEmpty, normalizedHints.utf16.count <= 2_000 else {
            throw PendingAnalysisQueueError.invalidHints
        }
        return try await enqueue(
            mealID: mealID,
            imageRelativePath: nil,
            mode: .meal,
            hints: normalizedHints
        )
    }

    private func enqueue(
        mealID: UUID,
        imageRelativePath: String?,
        mode: MealCaptureMode,
        hints: String?
    ) async throws -> UUID {
        let requestID = UUID()
        let now = currentDate
        do {
            try await database.writer.write { db in
                try db.execute(
                    sql: """
                    INSERT INTO meals (
                        id, consumedAt, localDay, mode, state, imageRelativePath
                    ) VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    arguments: [
                        mealID.uuidString,
                        now,
                        LocalDay.identifier(for: now),
                        mode.rawValue,
                        MealState.pendingAnalysis.rawValue,
                        imageRelativePath,
                    ]
                )
                try db.execute(
                    sql: """
                    INSERT INTO pendingAnalyses (
                        requestId, mealId, imageRelativePath, mode, hints, createdAt, updatedAt,
                        attemptCount, nextAttemptAt, lastErrorCode, status,
                        leaseToken, leaseExpiresAt, resultPayload, responseFingerprint
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, NULL, ?, NULL, NULL, NULL, NULL)
                    """,
                    arguments: [
                        requestID.uuidString,
                        mealID.uuidString,
                        imageRelativePath,
                        mode.rawValue,
                        hints,
                        now,
                        now,
                        now,
                        PendingAnalysisStatus.pending.rawValue,
                    ]
                )
            }
        } catch {
            if let databaseError = error as? DatabaseError,
               databaseError.resultCode == .SQLITE_CONSTRAINT {
                throw PendingAnalysisQueueError.duplicateMeal
            }
            throw error
        }

        await process(requestID: requestID)
        return requestID
    }

    func process(requestID: UUID) async {
        let now = currentDate
        guard let claimed = claim(requestID: requestID, now: now) else {
            return
        }

        do {
            let imageData: Data?
            if let relativePath = claimed.snapshot.imageRelativePath {
                let imageURL = imageDirectory.appending(
                    path: relativePath,
                    directoryHint: .notDirectory
                )
                let storedImage = try Data(contentsOf: imageURL)
                guard storedImage.count <= ImageProcessor.maximumImageBytes,
                      ImageProcessor.hasJPEGMagic(storedImage) else {
                    throw PendingAnalysisQueueError.invalidImage
                }
                imageData = storedImage
            } else {
                guard claimed.snapshot.mode == .meal,
                      claimed.snapshot.hints?
                        .trimmingCharacters(in: .whitespacesAndNewlines)
                        .isEmpty == false else {
                    throw PendingAnalysisQueueError.invalidHints
                }
                imageData = nil
            }
            let result = try await analyzer.analyze(
                requestID: UUID(),
                mode: claimed.snapshot.mode,
                imageData: imageData,
                hints: claimed.snapshot.hints
            )
            try apply(
                result: result,
                requestID: requestID,
                leaseToken: claimed.leaseToken,
                now: currentDate
            )
        } catch {
            recordFailure(
                error: error,
                requestID: requestID,
                leaseToken: claimed.leaseToken,
                now: currentDate
            )
        }
    }

    func processEligible(now: Date) async {
        let requestIDs: [UUID] = (try? await database.writer.read { db in
            try String.fetchAll(
                db,
                sql: """
                SELECT requestId
                FROM pendingAnalyses
                WHERE
                    (status = ? AND (nextAttemptAt IS NULL OR nextAttemptAt <= ?))
                    OR
                    (status = ? AND leaseExpiresAt <= ?)
                ORDER BY createdAt, requestId
                """,
                arguments: [
                    PendingAnalysisStatus.pending.rawValue,
                    now,
                    PendingAnalysisStatus.processing.rawValue,
                    now,
                ]
            ).compactMap(UUID.init(uuidString:))
        }) ?? []
        for requestID in requestIDs {
            await process(requestID: requestID)
        }
    }

    func retryNow(requestID: UUID) async {
        let now = currentDate
        _ = try? await database.writer.write { db in
            guard let current = try Self.durableState(requestID: requestID, in: db) else {
                return
            }
            try Self.writeTransition(
                current.retrying(at: now),
                requestID: requestID,
                updatedAt: now,
                guardedBy: .retryable,
                in: db
            )
        }
        await process(requestID: requestID)
    }

    func snapshot(requestID: UUID) -> PendingAnalysisSnapshot? {
        try? database.writer.read { db in
            try Self.fetchSnapshot(requestID: requestID, in: db)
        }
    }

    func latestRecoverableRequestID() -> UUID? {
        try? database.writer.read { db in
            try String.fetchOne(
                db,
                sql: """
                SELECT pendingAnalyses.requestId
                FROM pendingAnalyses
                JOIN meals ON meals.id = pendingAnalyses.mealId
                WHERE pendingAnalyses.status != ?
                   OR meals.state = ?
                ORDER BY pendingAnalyses.updatedAt DESC, pendingAnalyses.requestId DESC
                LIMIT 1
                """,
                arguments: [
                    PendingAnalysisStatus.completed.rawValue,
                    MealState.awaitingConfirmation.rawValue,
                ]
            ).flatMap(UUID.init(uuidString:))
        }
    }

    func nextAutomaticAttemptDate() -> Date? {
        try? database.writer.read { db in
            try Date.fetchOne(
                db,
                sql: """
                SELECT MIN(eligibleAt)
                FROM (
                    SELECT COALESCE(nextAttemptAt, createdAt) AS eligibleAt
                    FROM pendingAnalyses
                    WHERE status = ?
                    UNION ALL
                    SELECT leaseExpiresAt AS eligibleAt
                    FROM pendingAnalyses
                    WHERE status = ? AND leaseExpiresAt IS NOT NULL
                )
                """,
                arguments: [
                    PendingAnalysisStatus.pending.rawValue,
                    PendingAnalysisStatus.processing.rawValue,
                ]
            )
        }
    }

    func reconcileOrphanedImages(
        now: Date,
        gracePeriod: TimeInterval = 60 * 60
    ) {
        guard gracePeriod >= 0 else { return }
        let referencedPaths: Set<String> = (try? database.writer.read { db in
            let mealPaths = try String.fetchAll(
                db,
                sql: "SELECT imageRelativePath FROM meals WHERE imageRelativePath IS NOT NULL"
            )
            let pendingPaths = try String.fetchAll(
                db,
                sql: "SELECT imageRelativePath FROM pendingAnalyses WHERE imageRelativePath IS NOT NULL"
            )
            return Set(mealPaths + pendingPaths)
        }) ?? []
        guard let files = try? FileManager.default.contentsOfDirectory(
            at: imageDirectory,
            includingPropertiesForKeys: [.isRegularFileKey, .contentModificationDateKey],
            options: [.skipsHiddenFiles]
        ) else {
            return
        }
        let cutoff = now.addingTimeInterval(-gracePeriod)
        for fileURL in files {
            let name = fileURL.lastPathComponent
            let stem = String(name.dropLast(4))
            guard name.hasSuffix(".jpg"),
                  let identifier = UUID(uuidString: stem),
                  name == "\(identifier.uuidString.lowercased()).jpg",
                  !referencedPaths.contains(name),
                  let values = try? fileURL.resourceValues(
                    forKeys: [.isRegularFileKey, .contentModificationDateKey]
                  ),
                  values.isRegularFile == true,
                  let modifiedAt = values.contentModificationDate,
                  modifiedAt <= cutoff else {
                continue
            }
            try? FileManager.default.removeItem(at: fileURL)
        }
    }

    private func removeImageIfUnreferenced(
        at imageURL: URL,
        relativePath: String
    ) {
        let isReferenced = (try? database.writer.read { db in
            let mealCount = try Int.fetchOne(
                db,
                sql: "SELECT COUNT(*) FROM meals WHERE imageRelativePath = ?",
                arguments: [relativePath]
            ) ?? 0
            let pendingCount = try Int.fetchOne(
                db,
                sql: "SELECT COUNT(*) FROM pendingAnalyses WHERE imageRelativePath = ?",
                arguments: [relativePath]
            ) ?? 0
            return mealCount + pendingCount > 0
        }) ?? true
        if !isReferenced {
            try? FileManager.default.removeItem(at: imageURL)
        }
    }

    private var currentDate: Date {
        fixedNow ?? .now
    }

    private func relativeImagePath(for imageURL: URL) throws -> String {
        let standardized = imageURL.standardizedFileURL
        let directoryPath = imageDirectory.path.hasSuffix("/")
            ? imageDirectory.path
            : imageDirectory.path + "/"
        guard standardized.path.hasPrefix(directoryPath),
              standardized.deletingLastPathComponent() == imageDirectory else {
            throw PendingAnalysisQueueError.imageOutsideQueueDirectory
        }
        return standardized.lastPathComponent
    }

    private struct Claim: Sendable {
        let snapshot: PendingAnalysisSnapshot
        let leaseToken: String
    }

    private struct DurableState {
        let mealID: String?
        let attemptCount: Int
        let nextAttemptAt: Date?
        let lastErrorCode: String?
        let status: PendingAnalysisStatus
        let leaseToken: String?
        let leaseExpiresAt: Date?
        let resultPayload: Data?
        let responseFingerprint: String?

        var isLegal: Bool {
            switch status {
            case .pending:
                leaseToken == nil && leaseExpiresAt == nil
            case .processing:
                leaseToken != nil && leaseExpiresAt != nil
            case .manualRetry:
                nextAttemptAt == nil && leaseToken == nil && leaseExpiresAt == nil
            case .completed:
                nextAttemptAt == nil
                    && lastErrorCode == nil
                    && leaseToken == nil
                    && leaseExpiresAt == nil
                    && resultPayload != nil
            }
        }

        func claiming(token: String, expiresAt: Date) -> Self {
            Self(
                mealID: mealID,
                attemptCount: attemptCount,
                nextAttemptAt: nextAttemptAt,
                lastErrorCode: lastErrorCode,
                status: .processing,
                leaseToken: token,
                leaseExpiresAt: expiresAt,
                resultPayload: nil,
                responseFingerprint: nil
            )
        }

        func retrying(at date: Date) -> Self {
            Self(
                mealID: mealID,
                attemptCount: attemptCount,
                nextAttemptAt: date,
                lastErrorCode: nil,
                status: .pending,
                leaseToken: nil,
                leaseExpiresAt: nil,
                resultPayload: nil,
                responseFingerprint: nil
            )
        }

        func completing(payload: Data, fingerprint: String) -> Self {
            Self(
                mealID: mealID,
                attemptCount: attemptCount,
                nextAttemptAt: nil,
                lastErrorCode: nil,
                status: .completed,
                leaseToken: nil,
                leaseExpiresAt: nil,
                resultPayload: payload,
                responseFingerprint: fingerprint
            )
        }

        func failing(errorCode: String, nextAttemptAt: Date?) -> Self {
            Self(
                mealID: mealID,
                attemptCount: attemptCount + 1,
                nextAttemptAt: nextAttemptAt,
                lastErrorCode: errorCode,
                status: nextAttemptAt == nil ? .manualRetry : .pending,
                leaseToken: nil,
                leaseExpiresAt: nil,
                resultPayload: nil,
                responseFingerprint: nil
            )
        }
    }

    private enum TransitionGuard {
        case claim(eligibleAt: Date)
        case leased(token: String)
        case retryable
    }

    private static func durableState(
        requestID: UUID,
        in db: Database
    ) throws -> DurableState? {
        guard let row = try Row.fetchOne(
            db,
            sql: """
            SELECT mealId, attemptCount, nextAttemptAt, lastErrorCode, status,
                   leaseToken, leaseExpiresAt, resultPayload, responseFingerprint
            FROM pendingAnalyses
            WHERE requestId = ?
            """,
            arguments: [requestID.uuidString]
        ),
        let statusRaw: String = row["status"],
        let status = PendingAnalysisStatus(rawValue: statusRaw) else {
            return nil
        }
        let state = DurableState(
            mealID: row["mealId"],
            attemptCount: row["attemptCount"],
            nextAttemptAt: row["nextAttemptAt"],
            lastErrorCode: row["lastErrorCode"],
            status: status,
            leaseToken: row["leaseToken"],
            leaseExpiresAt: row["leaseExpiresAt"],
            resultPayload: row["resultPayload"],
            responseFingerprint: row["responseFingerprint"]
        )
        guard state.isLegal else {
            throw PendingAnalysisQueueError.invalidDurableState
        }
        return state
    }

    @discardableResult
    private static func writeTransition(
        _ state: DurableState,
        requestID: UUID,
        updatedAt: Date,
        guardedBy transitionGuard: TransitionGuard,
        in db: Database
    ) throws -> Bool {
        let assignments = """
        UPDATE pendingAnalyses
        SET attemptCount = ?, nextAttemptAt = ?, lastErrorCode = ?, status = ?,
            updatedAt = ?, leaseToken = ?, leaseExpiresAt = ?,
            resultPayload = ?, responseFingerprint = ?
        WHERE requestId = ?
        """
        var arguments: StatementArguments = [
            state.attemptCount,
            state.nextAttemptAt,
            state.lastErrorCode,
            state.status.rawValue,
            updatedAt,
            state.leaseToken,
            state.leaseExpiresAt,
            state.resultPayload,
            state.responseFingerprint,
            requestID.uuidString,
        ]
        let sql: String
        switch transitionGuard {
        case .claim(let eligibleAt):
            sql = assignments + """
             AND (
                (status = ? AND (nextAttemptAt IS NULL OR nextAttemptAt <= ?))
                OR
                (status = ? AND leaseExpiresAt <= ?)
             )
            """
            arguments += [
                PendingAnalysisStatus.pending.rawValue,
                eligibleAt,
                PendingAnalysisStatus.processing.rawValue,
                eligibleAt,
            ]
        case .leased(let token):
            sql = assignments + " AND status = ? AND leaseToken = ?"
            arguments += [PendingAnalysisStatus.processing.rawValue, token]
        case .retryable:
            sql = assignments + " AND status IN (?, ?, ?)"
            arguments += [
                PendingAnalysisStatus.pending.rawValue,
                PendingAnalysisStatus.manualRetry.rawValue,
                PendingAnalysisStatus.processing.rawValue,
            ]
        }
        try db.execute(sql: sql, arguments: arguments)
        return db.changesCount == 1
    }

    private func claim(requestID: UUID, now: Date) -> Claim? {
        try? database.writer.write { db in
            guard let current = try Self.durableState(requestID: requestID, in: db) else {
                return nil
            }
            let leaseToken = UUID().uuidString
            let state = current.claiming(
                token: leaseToken,
                expiresAt: now.addingTimeInterval(Self.leaseDuration)
            )
            guard try Self.writeTransition(
                state,
                requestID: requestID,
                updatedAt: now,
                guardedBy: .claim(eligibleAt: now),
                in: db
            ),
            let snapshot = try Self.fetchSnapshot(requestID: requestID, in: db) else {
                return nil
            }
            return Claim(snapshot: snapshot, leaseToken: leaseToken)
        }
    }

    private func apply(
        result: AnalyzerResult,
        requestID: UUID,
        leaseToken: String,
        now: Date
    ) throws {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        let payload = try encoder.encode(result)
        let fingerprint = SHA256.hash(data: payload).map { String(format: "%02x", $0) }.joined()

        try database.writer.write { db in
            guard let current = try Self.durableState(requestID: requestID, in: db),
                  current.status == .processing,
                  current.leaseToken == leaseToken,
                  let mealID = current.mealID else {
                return
            }
            guard try Self.writeTransition(
                current.completing(payload: payload, fingerprint: fingerprint),
                requestID: requestID,
                updatedAt: now,
                guardedBy: .leased(token: leaseToken),
                in: db
            ) else {
                return
            }

            let mealState = try String.fetchOne(
                db,
                sql: "SELECT state FROM meals WHERE id = ?",
                arguments: [mealID]
            )
            if mealState == MealState.pendingAnalysis.rawValue {
                try db.execute(
                    sql: """
                    UPDATE meals
                    SET state = ?, rangeLower = ?, rangeUpper = ?, analysisSchemaVersion = ?
                    WHERE id = ? AND state = ?
                    """,
                    arguments: [
                        MealState.awaitingConfirmation.rawValue,
                        result.calorieRange.lower,
                        result.calorieRange.upper,
                        result.schemaVersion,
                        mealID,
                        MealState.pendingAnalysis.rawValue,
                    ]
                )
                if db.changesCount == 1 {
                    try db.execute(sql: "DELETE FROM mealItems WHERE mealId = ?", arguments: [mealID])
                    for (position, item) in result.items.enumerated() {
                        let domainItem = item.mealItem()
                        try db.execute(
                            sql: """
                            INSERT INTO mealItems (
                                id, mealId, position, name, amount, unit, calories,
                                proteinGrams, carbohydrateGrams, fatGrams, confidence,
                                nutritionSourceKind, nutritionProvider, externalFoodID,
                                nutritionRetrievedAt, nutrientBasis, servingMassGrams
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                            """,
                            arguments: [
                                domainItem.id.uuidString,
                                mealID,
                                position,
                                domainItem.name,
                                domainItem.amount,
                                domainItem.unit,
                                domainItem.calories,
                                domainItem.proteinGrams,
                                domainItem.carbohydrateGrams,
                                domainItem.fatGrams,
                                domainItem.confidence.rawValue,
                                domainItem.nutritionProvenance?.sourceKind.rawValue,
                                domainItem.nutritionProvenance?.provider,
                                domainItem.nutritionProvenance?.externalFoodID,
                                domainItem.nutritionProvenance?.retrievedAt,
                                domainItem.nutritionProvenance?.nutrientBasis,
                                domainItem.nutritionProvenance?.servingMassGrams,
                            ]
                        )
                    }
                }
            }

        }
    }

    private func recordFailure(
        error: Error,
        requestID: UUID,
        leaseToken: String,
        now: Date
    ) {
        _ = try? database.writer.write { db in
            guard let current = try Self.durableState(requestID: requestID, in: db),
                  current.status == .processing,
                  current.leaseToken == leaseToken else {
                return
            }
            let attemptCount = current.attemptCount + 1
            let isConfigurationUnavailable =
                (error as? AnalyzerClientError) == .configurationUnavailable
            let delay = !isConfigurationUnavailable
                && Self.retryDelays.indices.contains(attemptCount - 1)
                ? Self.retryDelays[attemptCount - 1]
                : nil
            let nextAttemptAt = delay.map { now.addingTimeInterval($0) }
            try Self.writeTransition(
                current.failing(
                    errorCode: Self.errorCode(for: error),
                    nextAttemptAt: nextAttemptAt
                ),
                requestID: requestID,
                updatedAt: now,
                guardedBy: .leased(token: leaseToken),
                in: db
            )
        }
    }

    private static func errorCode(for error: Error) -> String {
        switch error {
        case let error as AnalyzerClientError:
            switch error {
            case .unsupportedMode: return "unsupported_mode"
            case .invalidResponse: return "invalid_response"
            case .server(let statusCode): return "server_\(statusCode)"
            case .network(let code): return "network_\(code.rawValue)"
            case .authentication: return "authentication_failed"
            case .configurationUnavailable: return "configuration_unavailable"
            }
        case PendingAnalysisQueueError.invalidImage:
            return "invalid_image"
        case PendingAnalysisQueueError.invalidHints:
            return "invalid_hints"
        default:
            return "analysis_failed"
        }
    }

    private static func fetchSnapshot(
        requestID: UUID,
        in db: Database
    ) throws -> PendingAnalysisSnapshot? {
        guard let row = try Row.fetchOne(
            db,
            sql: "SELECT * FROM pendingAnalyses WHERE requestId = ?",
            arguments: [requestID.uuidString]
        ),
        let requestString: String = row["requestId"],
        let storedRequestID = UUID(uuidString: requestString),
        let mealString: String = row["mealId"],
        let mealID = UUID(uuidString: mealString),
        let modeRaw: String = row["mode"],
        let mode = MealCaptureMode(rawValue: modeRaw),
        let statusRaw: String = row["status"],
        let status = PendingAnalysisStatus(rawValue: statusRaw) else {
            return nil
        }
        let payload: Data? = row["resultPayload"]
        let result = payload.flatMap { try? AnalyzerClient.decode($0, mode: mode) }
        return PendingAnalysisSnapshot(
            requestID: storedRequestID,
            mealID: mealID,
            imageRelativePath: row["imageRelativePath"],
            mode: mode,
            hints: row["hints"],
            createdAt: row["createdAt"],
            updatedAt: row["updatedAt"],
            attemptCount: row["attemptCount"],
            nextAttemptAt: row["nextAttemptAt"],
            lastErrorCode: row["lastErrorCode"],
            status: status,
            result: result
        )
    }
}
