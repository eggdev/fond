import Foundation

protocol LocalSettingsClearing: Sendable {
    func clearAll() async throws
}

struct UserDefaultsSettingsCleaner: LocalSettingsClearing, Sendable {
    let bundleIdentifier: String

    func clearAll() async throws {
        UserDefaults.standard.removePersistentDomain(forName: bundleIdentifier)
        UserDefaults.standard.synchronize()
    }
}

struct ResetFileSystem: Sendable {
    private let remove: @Sendable (URL) throws -> Void

    init(removeItem: @escaping @Sendable (URL) throws -> Void) {
        remove = removeItem
    }

    func removeItemIfPresent(at url: URL) throws {
        try remove(url)
    }

    static let live = Self { url in
        do {
            try FileManager.default.removeItem(at: url)
        } catch let error as CocoaError where error.code == .fileNoSuchFile {
            // Missing is success: every reset attempt walks the same ordered teardown.
        }
    }
}

struct ResetService: Sendable {
    private let coordinator: ResetCoordinator

    init(
        database: AppDatabase,
        databaseURL: URL,
        imageDirectory: URL,
        settingsCleaner: any LocalSettingsClearing,
        appAttestKeyStore: any AppAttestKeyStoring,
        fileSystem: ResetFileSystem = .live
    ) {
        coordinator = ResetCoordinator(
            database: database,
            databaseURL: databaseURL,
            imageDirectory: imageDirectory,
            settingsCleaner: settingsCleaner,
            appAttestKeyStore: appAttestKeyStore,
            fileSystem: fileSystem
        )
    }

    func resetAllLocalData() async throws {
        try await coordinator.resetAllLocalData()
    }
}

private actor ResetCoordinator {
    private let database: AppDatabase
    private let databaseURL: URL
    private let imageDirectory: URL
    private let settingsCleaner: any LocalSettingsClearing
    private let appAttestKeyStore: any AppAttestKeyStoring
    private let fileSystem: ResetFileSystem
    private var databaseClosed = false

    init(
        database: AppDatabase,
        databaseURL: URL,
        imageDirectory: URL,
        settingsCleaner: any LocalSettingsClearing,
        appAttestKeyStore: any AppAttestKeyStoring,
        fileSystem: ResetFileSystem
    ) {
        self.database = database
        self.databaseURL = databaseURL.standardizedFileURL
        self.imageDirectory = imageDirectory.standardizedFileURL
        self.settingsCleaner = settingsCleaner
        self.appAttestKeyStore = appAttestKeyStore
        self.fileSystem = fileSystem
    }

    func resetAllLocalData() async throws {
        if !databaseClosed {
            try database.close()
            databaseClosed = true
        }

        // Database access is closed before unlinking any SQLite files. Missing files are
        // success so a reset interrupted by a filesystem error can be retried safely.
        try fileSystem.removeItemIfPresent(at: databaseURL)
        try fileSystem.removeItemIfPresent(at: URL(fileURLWithPath: databaseURL.path + "-wal"))
        try fileSystem.removeItemIfPresent(at: URL(fileURLWithPath: databaseURL.path + "-shm"))
        try fileSystem.removeItemIfPresent(at: imageDirectory)
        try await settingsCleaner.clearAll()
        try await appAttestKeyStore.deleteKeyId()
    }
}
