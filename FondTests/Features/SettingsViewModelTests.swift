import Foundation
import XCTest
@testable import Fond

@MainActor
final class SettingsViewModelTests: XCTestCase {
    func testLoadExposesHealthGoalUnitsAndImagePolicy() throws {
        let database = try AppDatabase.inMemory()
        let settings = SettingsStore(database: database)
        try settings.set(GoalSettings(
            displayUnits: .metric,
            lossRatePoundsPerWeek: 0.75,
            fallbackProfile: nil,
            hasAcknowledgedAggressiveRate: false
        ), for: "goals")
        try settings.set(ImageRetentionPolicy.deleteAfterConfirmation, for: ImageRetentionPolicy.settingsKey)

        let model = SettingsViewModel(
            settingsStore: settings,
            exporter: RecordingExporter(),
            resetService: RecordingResetService(),
            healthDataAvailable: true
        )
        try model.load()

        XCTAssertEqual(model.healthAvailabilityLabel, "Available on this iPhone")
        XCTAssertEqual(model.lossRatePoundsPerWeek, 0.75)
        XCTAssertEqual(model.displayUnits, .metric)
        XCTAssertEqual(model.imageRetentionPolicy, .deleteAfterConfirmation)
    }

    func testSettingsChangesPersistImmediately() throws {
        let database = try AppDatabase.inMemory()
        let settings = SettingsStore(database: database)
        try settings.set(GoalSettings(
            displayUnits: .imperial,
            lossRatePoundsPerWeek: 0.5,
            fallbackProfile: nil,
            hasAcknowledgedAggressiveRate: false
        ), for: "goals")
        let model = SettingsViewModel(
            settingsStore: settings,
            exporter: RecordingExporter(),
            resetService: RecordingResetService(),
            healthDataAvailable: false
        )
        try model.load()

        try model.setDisplayUnits(.metric)
        try model.setLossRate(1)
        try model.setImageRetentionPolicy(.deleteAfterConfirmation)

        let goals = try XCTUnwrap(settings.value(for: "goals", as: GoalSettings.self))
        XCTAssertEqual(goals.displayUnits, .metric)
        XCTAssertEqual(goals.lossRatePoundsPerWeek, 1)
        XCTAssertEqual(try settings.value(for: ImageRetentionPolicy.settingsKey, as: ImageRetentionPolicy.self), .deleteAfterConfirmation)
    }

    func testNutritionGoalsPersistTogetherAndRefreshProteinSource() throws {
        let database = try AppDatabase.inMemory()
        let settings = SettingsStore(database: database)
        try settings.set(GoalSettings(
            displayUnits: .imperial,
            lossRatePoundsPerWeek: 0.5,
            fallbackProfile: nil,
            hasAcknowledgedAggressiveRate: false
        ), for: GoalSettings.settingsKey)
        let model = SettingsViewModel(
            settingsStore: settings,
            exporter: RecordingExporter(),
            resetService: RecordingResetService(),
            healthDataAvailable: true
        )
        try model.load()
        let weight = try TargetWeightRange(
            minimumPounds: 160,
            preferredPounds: 165,
            maximumPounds: 170
        )
        let protein = try ProteinTargetRange(
            minimumGrams: 145,
            preferredGrams: 155,
            maximumGrams: 170
        )

        try model.setNutritionGoals(
            targetWeightRange: weight,
            manualProteinTargetRange: protein
        )

        let stored = try XCTUnwrap(
            settings.value(for: GoalSettings.settingsKey, as: GoalSettings.self)
        )
        XCTAssertEqual(stored.targetWeightRange, weight)
        XCTAssertEqual(stored.manualProteinTargetRange, protein)
        XCTAssertEqual(model.proteinTarget?.source, .manual)
    }

    func testResetRequiresExactTypedDeleteAndRoutesAfterSuccess() async throws {
        let reset = RecordingResetService()
        var didReset = false
        let model = SettingsViewModel(
            settingsStore: SettingsStore(database: try AppDatabase.inMemory()),
            exporter: RecordingExporter(),
            resetService: reset,
            healthDataAvailable: true,
            didReset: { didReset = true }
        )

        model.resetConfirmation = "delete"
        XCTAssertFalse(model.canReset)
        await model.resetAllLocalData()
        let resetCountBeforeConfirmation = await reset.count()
        XCTAssertEqual(resetCountBeforeConfirmation, 0)

        model.resetConfirmation = "DELETE"
        XCTAssertTrue(model.canReset)
        await model.resetAllLocalData()

        let resetCountAfterConfirmation = await reset.count()
        XCTAssertEqual(resetCountAfterConfirmation, 1)
        XCTAssertTrue(didReset)
    }

    func testExportPublishesShareItemsOnlyAfterFilesExist() async throws {
        let directory = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let jsonURL = directory.appending(path: "fond-export.json")
        try Data("{}".utf8).write(to: jsonURL)
        let exporter = RecordingExporter(jsonURL: jsonURL)
        let model = SettingsViewModel(
            settingsStore: SettingsStore(database: try AppDatabase.inMemory()),
            exporter: exporter,
            resetService: RecordingResetService(),
            healthDataAvailable: true,
            exportDirectory: { directory }
        )

        await model.export(.json)

        XCTAssertEqual(model.shareURLs, [jsonURL])
        XCTAssertTrue(model.isShareSheetPresented)
        XCTAssertNil(model.errorMessage)
        let jsonExportCount = await exporter.jsonCount()
        XCTAssertEqual(jsonExportCount, 1)
    }
}

private actor RecordingExporter: DataExporting {
    private var jsonCalls = 0
    private let jsonURL: URL?
    init(jsonURL: URL? = nil) { self.jsonURL = jsonURL }
    func exportJSON(to directory: URL) async throws -> URL {
        jsonCalls += 1
        return jsonURL ?? directory.appending(path: "fond-export.json")
    }
    func exportCSV(to directory: URL) async throws -> [URL] { [] }
    func jsonCount() -> Int { jsonCalls }
}

private actor RecordingResetService: LocalDataResetting {
    private var calls = 0
    func resetAllLocalData() async throws { calls += 1 }
    func count() -> Int { calls }
}
