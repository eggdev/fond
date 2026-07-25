import Foundation
import GRDB

enum AppStorageIdentity: Equatable, Sendable {
    case personal
    case verification(String)

    var isVerification: Bool {
        if case .verification = self {
            return true
        }
        return false
    }
}

enum AppStorageError: Error, Equatable, Sendable {
    case invalidVerificationIdentifier
    case cannotResetPersonalStorage
}

struct AppStoragePaths: Equatable, Sendable {
    let identity: AppStorageIdentity
    let rootDirectory: URL
    let databaseURL: URL
    let mealImageDirectory: URL

    static func make(
        identity: AppStorageIdentity,
        applicationSupportDirectory: URL? = nil,
        resetVerification: Bool = false
    ) throws -> Self {
        let support = try applicationSupportDirectory ?? FileManager.default.url(
            for: .applicationSupportDirectory,
            in: .userDomainMask,
            appropriateFor: nil,
            create: true
        )
        let rootDirectory: URL
        switch identity {
        case .personal:
            guard !resetVerification else {
                throw AppStorageError.cannotResetPersonalStorage
            }
            rootDirectory = support.appending(path: "Fond", directoryHint: .isDirectory)
        case .verification(let identifier):
            guard Self.isValidVerificationIdentifier(identifier) else {
                throw AppStorageError.invalidVerificationIdentifier
            }
            rootDirectory = support
                .appending(path: "FondVerification", directoryHint: .isDirectory)
                .appending(path: identifier, directoryHint: .isDirectory)
            if resetVerification {
                do {
                    try FileManager.default.removeItem(at: rootDirectory)
                } catch let error as CocoaError where error.code == .fileNoSuchFile {
                    // A missing verification root is already reset.
                }
            }
        }
        try FileManager.default.createDirectory(
            at: rootDirectory,
            withIntermediateDirectories: true
        )
        let mealImageDirectory = rootDirectory.appending(
            path: "MealImages",
            directoryHint: .isDirectory
        )
        try FileManager.default.createDirectory(
            at: mealImageDirectory,
            withIntermediateDirectories: true
        )
        return Self(
            identity: identity,
            rootDirectory: rootDirectory,
            databaseURL: rootDirectory.appending(path: "fond.sqlite"),
            mealImageDirectory: mealImageDirectory
        )
    }

    static func purgeVerification(
        identifier: String,
        applicationSupportDirectory: URL? = nil
    ) throws {
        guard Self.isValidVerificationIdentifier(identifier) else {
            throw AppStorageError.invalidVerificationIdentifier
        }
        let support = try applicationSupportDirectory ?? FileManager.default.url(
            for: .applicationSupportDirectory,
            in: .userDomainMask,
            appropriateFor: nil,
            create: true
        )
        let rootDirectory = support
            .appending(path: "FondVerification", directoryHint: .isDirectory)
            .appending(path: identifier, directoryHint: .isDirectory)
        do {
            try FileManager.default.removeItem(at: rootDirectory)
        } catch let error as CocoaError where error.code == .fileNoSuchFile {
            // Purging an absent verification run is idempotent.
        }
    }
    private static func isValidVerificationIdentifier(_ identifier: String) -> Bool {
        guard !identifier.isEmpty, identifier.count <= 128 else { return false }
        return identifier.unicodeScalars.allSatisfy {
            CharacterSet.alphanumerics.contains($0) || $0 == "-" || $0 == "_"
        }
    }
}

struct AppDatabase: Sendable {
    let writer: any DatabaseWriter
    let databaseURL: URL?

    init(writer: any DatabaseWriter, databaseURL: URL? = nil) {
        self.writer = writer
        self.databaseURL = databaseURL
    }

    static func live(storage: AppStoragePaths) throws -> Self {
        var configuration = Configuration()
        configuration.foreignKeysEnabled = true
        configuration.prepareDatabase { database in
            try database.execute(sql: "PRAGMA journal_mode = WAL")
        }

        let pool = try DatabasePool(
            path: storage.databaseURL.path,
            configuration: configuration
        )
        try Migrations.migrator.migrate(pool)
        return Self(writer: pool, databaseURL: storage.databaseURL)
    }

    static func inMemory() throws -> Self {
        var configuration = Configuration()
        configuration.foreignKeysEnabled = true
        let queue = try DatabaseQueue(configuration: configuration)
        try Migrations.migrator.migrate(queue)
        return Self(writer: queue)
    }

    func close() throws {
        try writer.close()
    }
}
