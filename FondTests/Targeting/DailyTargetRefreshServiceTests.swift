import Foundation
import XCTest
@testable import Fond

final class DailyTargetRefreshServiceTests: XCTestCase {
    func testRefreshCreatesTodayTargetFromLatestHealthAndPreservesCalibratedBase() throws {
        let database = try AppDatabase.inMemory()
        let targetStore = TargetStore(database: database)
        let settingsStore = SettingsStore(database: database)
        let calendar = utcCalendarForDailyTargetRefresh()
        let now = try dailyTargetRefreshDate(hour: 12, calendar: calendar)
        let calibrationID = UUID()
        let calibratedAt = now.addingTimeInterval(-86_400)
        let previous = calibratedTarget(
            calibrationID: calibrationID,
            calibratedAt: calibratedAt
        )
        try targetStore.save(previous)
        try saveOnePoundGoal(in: settingsStore)
        let profile = HealthProfile(
            birthDate: Date(timeIntervalSince1970: 0),
            biologicalSex: .male,
            heightMeters: 1.8,
            weightKilograms: 180 / 2.204_622_621_8
        )
        let snapshot = healthSnapshot(
            profile: profile,
            localDay: "2026-01-02",
            activeEnergyKilocalories: 750,
            baselineActiveEnergyKilocalories: 450
        )
        let service = DailyTargetRefreshService(
            targetStore: targetStore,
            settingsStore: settingsStore,
            calendar: calendar
        )

        let refreshed = try XCTUnwrap(service.refresh(from: snapshot, now: now))

        XCTAssertEqual(refreshed.localDay, "2026-01-02")
        XCTAssertEqual(refreshed.maintenanceKcal, 2_600)
        XCTAssertEqual(refreshed.restingFloorKcal, 1_700)
        XCTAssertEqual(refreshed.desiredDeficitKcal, 500)
        XCTAssertEqual(refreshed.activeEnergyBaselineKcal, 450)
        XCTAssertEqual(refreshed.activityCreditKcal, 150)
        XCTAssertEqual(refreshed.targetKcal, 2_250)
        XCTAssertEqual(refreshed.weeklyBodyWeightPercent, 1 / 180 * 100, accuracy: 0.000_001)
        XCTAssertEqual(refreshed.safety, .recommended)
        XCTAssertEqual(refreshed.calculationVersion, 4)
        XCTAssertEqual(refreshed.calibrationDecisionID, calibrationID)
        XCTAssertEqual(refreshed.calibratedAt, calibratedAt)
        XCTAssertEqual(try targetStore.target(on: "2026-01-01"), previous)
        XCTAssertEqual(try targetStore.target(on: "2026-01-02"), refreshed)
    }

    func testRefreshUpdatesCurrentDayCreditAndAppliesCap() throws {
        let database = try AppDatabase.inMemory()
        let targetStore = TargetStore(database: database)
        let settingsStore = SettingsStore(database: database)
        let calendar = utcCalendarForDailyTargetRefresh()
        let now = try XCTUnwrap(calendar.date(from: DateComponents(
            year: 2026,
            month: 1,
            day: 2,
            hour: 18
        )))
        try targetStore.save(DailyTarget(
            localDay: "2026-01-02",
            maintenanceKcal: 2_500,
            restingFloorKcal: 1_600,
            desiredDeficitKcal: 300,
            activeEnergyBaselineKcal: 450,
            activityCreditKcal: 50,
            targetKcal: 2_250,
            weeklyBodyWeightPercent: 0.5,
            safety: .recommended,
            calculationVersion: 2
        ))
        let service = DailyTargetRefreshService(
            targetStore: targetStore,
            settingsStore: settingsStore,
            calendar: calendar
        )

        let refreshed = try XCTUnwrap(service.refresh(
            from: healthSnapshot(
                profile: nil,
                localDay: "2026-01-02",
                activeEnergyKilocalories: 1_200,
                baselineActiveEnergyKilocalories: 450
            ),
            now: now
        ))

        XCTAssertEqual(refreshed.activityCreditKcal, 300)
        XCTAssertEqual(refreshed.targetKcal, 2_500)
        XCTAssertEqual(refreshed.desiredDeficitKcal, 300)
        XCTAssertEqual(refreshed.weeklyBodyWeightPercent, 0.5)
    }

    func testRefreshDoesNotCreateTargetBeforeOnboardingProvidesABase() throws {
        let database = try AppDatabase.inMemory()
        let service = DailyTargetRefreshService(
            targetStore: TargetStore(database: database),
            settingsStore: SettingsStore(database: database),
            calendar: utcCalendarForDailyTargetRefresh()
        )

        XCTAssertNil(try service.refresh(
            from: healthSnapshot(
                profile: nil,
                localDay: "2026-01-02",
                activeEnergyKilocalories: 700,
                baselineActiveEnergyKilocalories: 450
            ),
            now: Date(timeIntervalSince1970: 1_767_312_000)
        ))
    }
}

private func calibratedTarget(
    calibrationID: UUID,
    calibratedAt: Date
) -> DailyTarget {
    DailyTarget(
        localDay: "2026-01-01",
        maintenanceKcal: 2_600,
        restingFloorKcal: 1_700,
        desiredDeficitKcal: 500,
        activeEnergyBaselineKcal: 400,
        activityCreditKcal: 40,
        targetKcal: 2_140,
        weeklyBodyWeightPercent: 0.55,
        safety: .recommended,
        calculationVersion: 4,
        calibrationDecisionID: calibrationID,
        calibratedAt: calibratedAt
    )
}

private func saveOnePoundGoal(in store: SettingsStore) throws {
    try store.set(
        GoalSettings(
            displayUnits: .imperial,
            lossRatePoundsPerWeek: 1,
            fallbackProfile: nil,
            hasAcknowledgedAggressiveRate: false
        ),
        for: GoalSettings.settingsKey
    )
}

private func dailyTargetRefreshDate(hour: Int, calendar: Calendar) throws -> Date {
    try XCTUnwrap(calendar.date(from: DateComponents(
        year: 2026,
        month: 1,
        day: 2,
        hour: hour
    )))
}

private func healthSnapshot(
    profile: HealthProfile?,
    localDay: String,
    activeEnergyKilocalories: Double?,
    baselineActiveEnergyKilocalories: Double
) -> HealthSyncSnapshot {
    HealthSyncSnapshot(
        profileStatus: profile.map(HealthProfileStatus.available) ?? .unavailable(.profileUnavailable),
        metricStatuses: Dictionary(
            uniqueKeysWithValues: HealthMetric.allCases.map { ($0, .available) }
        ),
        dailyAggregates: [DailyHealthAggregate(
            localDay: localDay,
            activeEnergyKilocalories: activeEnergyKilocalories,
            basalEnergyKilocalories: 1_650,
            sleepSeconds: nil,
            workoutSeconds: nil,
            bodyMassKilograms: profile?.weightKilograms,
            bodyFatRatio: nil,
            heightMeters: profile?.heightMeters
        )],
        baseline: HealthBaseline(
            validDayCount: 28,
            activeEnergyKilocalories: baselineActiveEnergyKilocalories,
            basalEnergyKilocalories: 1_650,
            maintenanceEnergyKilocalories: baselineActiveEnergyKilocalories + 1_650
        )
    )
}

private func utcCalendarForDailyTargetRefresh() -> Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(secondsFromGMT: 0)!
    return calendar
}
