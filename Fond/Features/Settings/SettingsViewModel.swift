import Foundation
import Observation

protocol DataExporting: Sendable {
    func exportJSON(to directory: URL) async throws -> URL
    func exportCSV(to directory: URL) async throws -> [URL]
}

protocol LocalDataResetting: Sendable {
    func resetAllLocalData() async throws
}

extension DataExporter: DataExporting {}
extension ResetService: LocalDataResetting {}

enum SettingsExportFormat: String, CaseIterable, Identifiable, Sendable {
    case json
    case csv

    var id: Self { self }
    var title: String { rawValue.uppercased() }
}

@MainActor
@Observable
final class SettingsViewModel {
    private(set) var healthAvailabilityLabel: String
    private(set) var lossRatePoundsPerWeek: Double = 0.5
    private(set) var displayUnits: DisplayUnits = .imperial
    private(set) var targetWeightRange: TargetWeightRange?
    private(set) var proteinTarget: ProteinTarget?
    private(set) var imageRetentionPolicy: ImageRetentionPolicy = .retain
    private(set) var shareURLs: [URL] = []
    var isShareSheetPresented = false
    var resetConfirmation = ""
    private(set) var isExporting = false
    private(set) var isResetting = false
    private(set) var errorMessage: String?

    private let settingsStore: SettingsStore
    private let exporter: any DataExporting
    private let resetService: any LocalDataResetting
    private let exportDirectory: @MainActor () throws -> URL
    private let didReset: @MainActor () -> Void

    init(
        settingsStore: SettingsStore,
        exporter: any DataExporting,
        resetService: any LocalDataResetting,
        healthDataAvailable: Bool,
        exportDirectory: @escaping @MainActor () throws -> URL = SettingsViewModel.makeExportDirectory,
        didReset: @escaping @MainActor () -> Void = {}
    ) {
        self.settingsStore = settingsStore
        self.exporter = exporter
        self.resetService = resetService
        self.healthAvailabilityLabel = healthDataAvailable
            ? "Available on this iPhone"
            : "Unavailable on this device"
        self.exportDirectory = exportDirectory
        self.didReset = didReset
    }

    var canReset: Bool {
        resetConfirmation == "DELETE" && !isResetting
    }

    func load() throws {
        let goals = try settingsStore.value(for: GoalSettings.settingsKey, as: GoalSettings.self)
        displayUnits = goals?.displayUnits ?? .imperial
        lossRatePoundsPerWeek = goals?.lossRatePoundsPerWeek ?? 0.5
        targetWeightRange = goals?.targetWeightRange
        proteinTarget = goals?.proteinTarget
        imageRetentionPolicy = try settingsStore.value(
            for: ImageRetentionPolicy.settingsKey,
            as: ImageRetentionPolicy.self
        ) ?? .retain
    }

    func setDisplayUnits(_ units: DisplayUnits) throws {
        var goals = try currentGoals()
        goals.displayUnits = units
        try settingsStore.set(goals, for: GoalSettings.settingsKey)
        displayUnits = units
        errorMessage = nil
    }

    func setLossRate(_ rate: Double) throws {
        guard OnboardingViewModel.lossRates.contains(rate) else {
            throw SettingsViewModelError.invalidLossRate
        }
        var goals = try currentGoals()
        goals.lossRatePoundsPerWeek = rate
        try settingsStore.set(goals, for: GoalSettings.settingsKey)
        lossRatePoundsPerWeek = rate
        errorMessage = nil
    }

    func setTargetWeightRange(_ range: TargetWeightRange) throws {
        var goals = try currentGoals()
        goals.targetWeightRange = range
        try settingsStore.set(goals, for: GoalSettings.settingsKey)
        targetWeightRange = range
        proteinTarget = goals.proteinTarget
        errorMessage = nil
    }

    func setManualProteinTargetRange(_ range: ProteinTargetRange?) throws {
        var goals = try currentGoals()
        goals.manualProteinTargetRange = range
        try settingsStore.set(goals, for: GoalSettings.settingsKey)
        targetWeightRange = goals.targetWeightRange
        proteinTarget = goals.proteinTarget
        errorMessage = nil
    }

    func setNutritionGoals(
        targetWeightRange: TargetWeightRange,
        manualProteinTargetRange: ProteinTargetRange?
    ) throws {
        var goals = try currentGoals()
        goals.targetWeightRange = targetWeightRange
        goals.manualProteinTargetRange = manualProteinTargetRange
        try settingsStore.set(goals, for: GoalSettings.settingsKey)
        self.targetWeightRange = targetWeightRange
        proteinTarget = goals.proteinTarget
        errorMessage = nil
    }

    func setImageRetentionPolicy(_ policy: ImageRetentionPolicy) throws {
        try settingsStore.set(policy, for: ImageRetentionPolicy.settingsKey)
        imageRetentionPolicy = policy
        errorMessage = nil
    }

    func export(_ format: SettingsExportFormat) async {
        guard !isExporting else { return }
        isExporting = true
        errorMessage = nil
        defer { isExporting = false }
        do {
            let directory = try exportDirectory()
            let urls: [URL]
            switch format {
            case .json:
                urls = [try await exporter.exportJSON(to: directory)]
            case .csv:
                urls = try await exporter.exportCSV(to: directory)
            }
            guard !urls.isEmpty, urls.allSatisfy({ FileManager.default.fileExists(atPath: $0.path) }) else {
                throw SettingsViewModelError.missingExportFile
            }
            shareURLs = urls
            isShareSheetPresented = true
        } catch {
            shareURLs = []
            errorMessage = "Fond couldn’t prepare the export. Your local data was not changed."
        }
    }

    func resetAllLocalData() async {
        guard canReset else { return }
        isResetting = true
        errorMessage = nil
        defer { isResetting = false }
        do {
            try await resetService.resetAllLocalData()
            resetConfirmation = ""
            didReset()
        } catch {
            errorMessage = "Reset did not finish. No data will reopen; retry to finish removing local files."
        }
    }

    private func currentGoals() throws -> GoalSettings {
        try settingsStore.value(for: GoalSettings.settingsKey, as: GoalSettings.self) ?? GoalSettings(
            displayUnits: displayUnits,
            lossRatePoundsPerWeek: lossRatePoundsPerWeek,
            fallbackProfile: nil,
            hasAcknowledgedAggressiveRate: false
        )
    }

    private static func makeExportDirectory() throws -> URL {
        let directory = FileManager.default.temporaryDirectory
            .appending(path: "FondExport-\(UUID().uuidString)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        return directory
    }
}

enum SettingsViewModelError: Error, Equatable, Sendable {
    case invalidLossRate
    case invalidTargetWeightRange
    case invalidProteinTargetRange
    case missingExportFile
}
