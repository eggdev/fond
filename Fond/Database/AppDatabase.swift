import Foundation
import GRDB

struct AppDatabase: Sendable {
    let writer: any DatabaseWriter
    let databaseURL: URL?

    init(writer: any DatabaseWriter, databaseURL: URL? = nil) {
        self.writer = writer
        self.databaseURL = databaseURL
    }

    static func live() throws -> Self {
        let support = try FileManager.default.url(
            for: .applicationSupportDirectory,
            in: .userDomainMask,
            appropriateFor: nil,
            create: true
        )
        let directory = support.appending(path: "Fond", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)

        var configuration = Configuration()
        configuration.foreignKeysEnabled = true
        configuration.prepareDatabase { database in
            try database.execute(sql: "PRAGMA journal_mode = WAL")
        }

        let databaseURL = directory.appending(path: "fond.sqlite")
        let pool = try DatabasePool(
            path: databaseURL.path,
            configuration: configuration
        )
        try Migrations.migrator.migrate(pool)
        return Self(writer: pool, databaseURL: databaseURL)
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
