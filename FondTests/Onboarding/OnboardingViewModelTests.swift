import Foundation
import XCTest
@testable import Fond

private actor StubOnboardingHealthSync: OnboardingHealthSyncing {
    private let result: Result<HealthSyncSnapshot, Error>
    private(set) var importCount = 0

    init(snapshot: HealthSyncSnapshot) {
        result = .success(snapshot)
    }

    init(error: Error) {
        result = .failure(error)
    }

    func initialImport(now: Date) async throws -> HealthSyncSnapshot {
        importCount += 1
        return try result.get()
    }
}

@MainActor
final class OnboardingViewModelTests: XCTestCase {
    private let now = Date(timeIntervalSince1970: 1_767_225_600)

    func testEveryCompletedStepPersistsAndResumesAfterRelaunch() async throws {
        let database = try AppDatabase.inMemory()
        let sync = StubOnboardingHealthSync(snapshot: completeSnapshot())
        var model = try makeModel(database: database, sync: sync)
        XCTAssertEqual(model.step, .privacy)

        await model.continueFromPrivacy()
        model = try makeModel(database: database, sync: sync)
        XCTAssertEqual(model.step, .healthAccess)

        await model.requestHealthAccess()
        model = try makeModel(database: database, sync: sync)
        XCTAssertEqual(model.step, .healthImport)
        XCTAssertEqual(model.healthAvailability, .available)

        try model.continueFromHealthImport()
        model = try makeModel(database: database, sync: sync)
        XCTAssertEqual(model.step, .unitsAndProfile)

        model.displayUnits = .imperial
        try await model.saveFallbackProfile(profile(weightKilograms: 81.6))
        model = try makeModel(database: database, sync: sync)
        XCTAssertEqual(model.step, .targetWeight)
        try model.saveTargetWeightRange(try XCTUnwrap(model.suggestedTargetWeightRange))
        model = try makeModel(database: database, sync: sync)
        XCTAssertEqual(model.step, .goalPace)

        model.selectedLossRate = 2
        try await model.saveGoal()
        model = try makeModel(database: database, sync: sync)
        XCTAssertEqual(model.step, .safetyAcknowledgment)
        XCTAssertEqual(model.selectedTarget?.safety, .aggressive)

        model.hasAcknowledgedAggressiveRate = true
        try await model.acknowledgeSafetyAndComplete()
        model = try makeModel(database: database, sync: sync)
        XCTAssertEqual(model.step, .complete)
        XCTAssertNotNil(try TargetStore(database: database).target(on: "2026-01-01"))
    }

    func testDeniedHealthAccessContinuesToProfileEntryWithoutInferringAuthorizationState() async throws {
        let database = try AppDatabase.inMemory()
        let sync = StubOnboardingHealthSync(error: HealthDataError.authorizationDenied)
        let model = try makeModel(database: database, sync: sync)
        await model.continueFromPrivacy()

        await model.requestHealthAccess()

        XCTAssertEqual(model.step, .healthImport)
        XCTAssertEqual(model.healthAvailability, .unavailable)
        try model.continueFromHealthImport()
        XCTAssertEqual(model.step, .unitsAndProfile)
        XCTAssertTrue(model.requiresFallbackProfile)
    }

    func testPartialImportNamesMissingMetricsAndUsesImportedProfile() async throws {
        let model = try makeModel(
            database: AppDatabase.inMemory(),
            sync: StubOnboardingHealthSync(snapshot: partialSnapshot())
        )
        await model.continueFromPrivacy()
        await model.requestHealthAccess()

        XCTAssertEqual(model.healthAvailability, .partial(missing: [.sleep, .workout]))
        XCTAssertFalse(model.requiresFallbackProfile)
    }

    func testAggressivePaceCannotCompleteBeforeExplicitAcknowledgment() async throws {
        let database = try AppDatabase.inMemory()
        let model = try makeModel(database: database, sync: StubOnboardingHealthSync(snapshot: completeSnapshot()))
        try await advanceToGoalPace(model)
        model.selectedLossRate = 2

        try await model.saveGoal()
        XCTAssertEqual(model.step, .safetyAcknowledgment)
        XCTAssertEqual(model.selectedTarget?.safety, .aggressive)

        await XCTAssertThrowsErrorAsync(try await model.acknowledgeSafetyAndComplete()) { error in
            XCTAssertEqual(error as? OnboardingError, .aggressiveRateNotAcknowledged)
        }
        XCTAssertEqual(model.step, .safetyAcknowledgment)
    }

    func testBelowRestingPaceOffersSlowerSelectionAndIsNeverRecommended() async throws {
        let database = try AppDatabase.inMemory()
        let snapshot = snapshot(
            profile: profile(weightKilograms: 68),
            baseline: HealthBaseline(
                validDayCount: 14,
                activeEnergyKilocalories: 400,
                basalEnergyKilocalories: 1_600,
                maintenanceEnergyKilocalories: 2_000
            )
        )
        let model = try makeModel(database: database, sync: StubOnboardingHealthSync(snapshot: snapshot))
        try await advanceToGoalPace(model)
        model.selectedLossRate = 1

        try await model.saveGoal()

        XCTAssertEqual(model.selectedTarget?.safety, .belowRestingFloor)
        XCTAssertFalse(model.isSelectedPaceRecommended)
        XCTAssertEqual(model.paceSafetyLabel, "Below your resting needs")
        XCTAssertEqual(model.slowerLossRate, 0.5)

        model.chooseSlowerPace()
        XCTAssertEqual(model.step, .goalPace)
        XCTAssertEqual(model.selectedLossRate, 0.5)
        XCTAssertTrue(model.isSelectedPaceRecommended)
    }

    func testMinimumPaceBelowRestingResumesAndCompletesWithExplicitMaintenanceStart() async throws {
        let database = try AppDatabase.inMemory()
        let snapshot = snapshot(
            profile: profile(weightKilograms: 68),
            baseline: HealthBaseline(
                validDayCount: 14,
                activeEnergyKilocalories: 50,
                basalEnergyKilocalories: 1_600,
                maintenanceEnergyKilocalories: 1_650
            )
        )
        let sync = StubOnboardingHealthSync(snapshot: snapshot)
        var model = try makeModel(database: database, sync: sync)
        try await advanceToGoalPace(model)
        model.selectedLossRate = 0.25
        try await model.saveGoal()
        XCTAssertEqual(model.selectedTarget?.safety, .belowRestingFloor)
        XCTAssertNil(model.slowerLossRate)

        model = try makeModel(database: database, sync: sync)
        XCTAssertEqual(model.step, .safetyAcknowledgment)
        XCTAssertEqual(model.selectedTarget?.safety, .belowRestingFloor)

        try await model.startAtMaintenanceAndComplete()

        XCTAssertEqual(model.step, .complete)
        let target = try XCTUnwrap(TargetStore(database: database).target(on: "2026-01-01"))
        XCTAssertEqual(target.targetKcal, 1_650, accuracy: 0.001)
        XCTAssertEqual(target.desiredDeficitKcal, 0, accuracy: 0.001)
        XCTAssertEqual(target.weeklyBodyWeightPercent, 0, accuracy: 0.001)
        XCTAssertEqual(target.safety, .recommended)
        let goals = try XCTUnwrap(
            SettingsStore(database: database).value(
                for: GoalSettings.settingsKey,
                as: GoalSettings.self
            )
        )
        XCTAssertEqual(goals.lossRatePoundsPerWeek, 0.25)
    }

    func testProfileValidationRejectsImpossibleValuesWithoutAdvancing() async throws {
        let model = try makeModel(
            database: AppDatabase.inMemory(),
            sync: StubOnboardingHealthSync(error: HealthDataError.authorizationDenied)
        )
        await model.continueFromPrivacy()
        await model.requestHealthAccess()
        try model.continueFromHealthImport()

        await XCTAssertThrowsErrorAsync(
            try await model.saveFallbackProfile(profile(weightKilograms: 0))
        ) { error in
            XCTAssertEqual(error as? OnboardingError, .invalidProfile)
        }
        XCTAssertEqual(model.step, .unitsAndProfile)
    }

    private func makeModel(
        database: AppDatabase,
        sync: any OnboardingHealthSyncing
    ) throws -> OnboardingViewModel {
        let fixedNow = now
        return try OnboardingViewModel(
            settingsStore: SettingsStore(database: database),
            healthSync: sync,
            targetStore: TargetStore(database: database),
            now: { fixedNow },
            calendar: utcCalendar()
        )
    }

    private func advanceToGoalPace(_ model: OnboardingViewModel) async throws {
        await model.continueFromPrivacy()
        await model.requestHealthAccess()
        try model.continueFromHealthImport()
        model.displayUnits = .imperial
        try await model.saveFallbackProfile(try XCTUnwrap(model.profile))
        XCTAssertEqual(model.step, .targetWeight)
        try model.saveTargetWeightRange(try XCTUnwrap(model.suggestedTargetWeightRange))
        XCTAssertEqual(model.step, .goalPace)
    }

    private func completeSnapshot() -> HealthSyncSnapshot {
        snapshot(
            profile: profile(weightKilograms: 81.6),
            baseline: HealthBaseline(
                validDayCount: 28,
                activeEnergyKilocalories: 800,
                basalEnergyKilocalories: 1_600,
                maintenanceEnergyKilocalories: 2_800
            )
        )
    }

    private func partialSnapshot() -> HealthSyncSnapshot {
        var statuses = Dictionary(uniqueKeysWithValues: HealthMetric.allCases.map { ($0, HealthMetricStatus.available) })
        statuses[.sleep] = .noData
        statuses[.workout] = .unavailable(.metricUnavailable(.workout))
        return HealthSyncSnapshot(
            profileStatus: .available(profile(weightKilograms: 81.6)),
            metricStatuses: statuses,
            dailyAggregates: [],
            baseline: HealthBaseline(
                validDayCount: 28,
                activeEnergyKilocalories: 800,
                basalEnergyKilocalories: 1_600,
                maintenanceEnergyKilocalories: 2_800
            )
        )
    }

    private func snapshot(profile: HealthProfile, baseline: HealthBaseline) -> HealthSyncSnapshot {
        HealthSyncSnapshot(
            profileStatus: .available(profile),
            metricStatuses: Dictionary(uniqueKeysWithValues: HealthMetric.allCases.map { ($0, .available) }),
            dailyAggregates: [],
            baseline: baseline
        )
    }

    private func profile(weightKilograms: Double) -> HealthProfile {
        HealthProfile(
            birthDate: Date(timeIntervalSince1970: 347_155_200),
            biologicalSex: .female,
            heightMeters: 1.68,
            weightKilograms: weightKilograms
        )
    }
}

private func utcCalendar() -> Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(secondsFromGMT: 0)!
    return calendar
}

@MainActor
private func XCTAssertThrowsErrorAsync<T>(
    _ expression: @autoclosure () async throws -> T,
    _ errorHandler: (Error) -> Void = { _ in },
    file: StaticString = #filePath,
    line: UInt = #line
) async {
    do {
        _ = try await expression()
        XCTFail("Expected expression to throw", file: file, line: line)
    } catch {
        errorHandler(error)
    }
}
