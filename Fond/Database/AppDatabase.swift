import Foundation
import GRDB

struct AppDatabase: Sendable {
    let writer: any DatabaseWriter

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

        let pool = try DatabasePool(
            path: directory.appending(path: "fond.sqlite").path,
            configuration: configuration
        )
        try Migrations.migrator.migrate(pool)
        return Self(writer: pool)
    }

    static func inMemory() throws -> Self {
        var configuration = Configuration()
        configuration.foreignKeysEnabled = true
        let queue = try DatabaseQueue(configuration: configuration)
        try Migrations.migrator.migrate(queue)
        return Self(writer: queue)
    }
}
