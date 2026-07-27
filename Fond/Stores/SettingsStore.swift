import Foundation
import GRDB

struct SettingsStore: Sendable {
    let database: AppDatabase

    func value<Value: Codable & Sendable>(for key: String, as type: Value.Type) throws -> Value? {
        let data = try database.writer.read { db in
            try SettingRecord.fetchOne(db, key: key)?.value
        }
        guard let data else {
            return nil
        }
        return try JSONDecoder().decode(type, from: data)
    }

    func set<Value: Codable & Sendable>(_ value: Value, for key: String) throws {
        let data = try JSONEncoder().encode(value)
        try database.writer.write { db in
            try SettingRecord(key: key, value: data).save(db)
        }
    }

    func removeValue(for key: String) throws {
        _ = try database.writer.write { db in
            try SettingRecord.deleteOne(db, key: key)
        }
    }
}

private struct SettingRecord: Codable, FetchableRecord, PersistableRecord, Sendable {
    static let databaseTableName = "settings"

    let key: String
    let value: Data
}
