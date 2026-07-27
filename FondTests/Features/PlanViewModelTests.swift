import Foundation
import XCTest
@testable import Fond

/// Plan reads persisted goals, targets, and weight, and writes the pace back.
///
/// Every test drives a real in-memory database through the real stores. The only
/// substituted input is the clock, because a projection date is meaningless
/// without a fixed "now" to measure from.
@MainActor
final class PlanViewModelTests: XCTestCase {
    private let referenceDate = Date(timeIntervalSince1970: 1_784_000_000) // 2026-07-13
    private var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "UTC")!
        return calendar
    }

    private func makeModel(
        database: AppDatabase
    ) -> PlanViewModel {
        PlanViewModel(
            settingsStore: SettingsStore(database: database),
            targetStore: TargetStore(database: database),
            healthStore: HealthStore(database: database),
            calendar: calendar,
            now: { [referenceDate] in referenceDate }
        )
    }

    private func saveGoals(
        in database: AppDatabase,
        lossRate: Double = 1.0,
        units: DisplayUnits = .imperial,
        goalWeightPounds: Double? = 168,
        fallbackWeightKilograms: Double? = nil
    ) throws {
        let range = try goalWeightPounds.map {
            try TargetWeightRange(minimumPounds: $0 - 5, preferredPounds: $0, maximumPounds: $0 + 5)
        }
        let goals = GoalSettings(
            displayUnits: units,
            lossRatePoundsPerWeek: lossRate,
            fallbackProfile: fallbackWeightKilograms.map {
                HealthProfile(
                    birthDate: Date(timeIntervalSince1970: 315_532_800),
                    biologicalSex: .notSet,
                    heightMeters: 1.78,
                    weightKilograms: $0
                )
            },
            hasAcknowledgedAggressiveRate: false,
            targetWeightRange: range
        )
        try SettingsStore(database: database).set(goals, for: GoalSettings.settingsKey)
    }

    private func saveWeight(in database: AppDatabase, pounds: Double) throws {
        try HealthStore(database: database).save(
            HealthObservation(
                id: UUID(),
                metric: .bodyMass,
                startAt: referenceDate,
                endAt: referenceDate,
                value: pounds / TargetWeightRange.poundsPerKilogram,
                canonicalUnit: HealthMetric.bodyMass.canonicalUnit,
                sourceBundle: HealthSource.appleHealthBundleIdentifier,
                localDay: LocalDay.identifier(for: referenceDate, calendar: calendar)
            )
        )
    }

    private func saveTarget(in database: AppDatabase, kcal: Double, restingFloor: Double?) throws {
        try TargetStore(database: database).save(
            DailyTarget(
                localDay: LocalDay.identifier(for: referenceDate, calendar: calendar),
                maintenanceKcal: 2_800,
                restingFloorKcal: restingFloor,
                desiredDeficitKcal: 500,
                activeEnergyBaselineKcal: 600,
                activityCreditKcal: 0,
                targetKcal: kcal,
                weeklyBodyWeightPercent: 0.5,
                safety: .recommended,
                calculationVersion: 1
            )
        )
    }

    // MARK: - Loading

    func testLoadReadsThePersistedPaceGoalAndTarget() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, lossRate: 1.5, units: .metric, goalWeightPounds: 170)
        try saveTarget(in: database, kcal: 2_500, restingFloor: 1_800)
        let model = makeModel(database: database)

        await model.load()

        XCTAssertEqual(model.lossRatePoundsPerWeek, 1.5)
        XCTAssertEqual(model.displayUnits, .metric)
        XCTAssertEqual(model.target?.targetKcal, 2_500)
        XCTAssertEqual(model.restingFloorKcal, 1_800)
        XCTAssertEqual(model.targetWeightRange?.preferredPounds ?? 0, 170, accuracy: 0.001)
        XCTAssertNil(model.errorMessage)
    }

    func testLoadFallsBackToSafeDefaultsOnAFreshInstall() async throws {
        let model = makeModel(database: try AppDatabase.inMemory())

        await model.load()

        XCTAssertEqual(model.lossRatePoundsPerWeek, 0.5, "A fresh install should default to the gentlest pace.")
        XCTAssertNil(model.target)
        XCTAssertNil(model.projection)
        XCTAssertNil(model.errorMessage, "An empty database is not an error state.")
    }

    /// Protein floor is derived from the goal weight range, not stored separately.
    func testProteinTargetIsDerivedFromTheGoalWeightRange() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, goalWeightPounds: 165)
        let model = makeModel(database: database)

        await model.load()

        XCTAssertEqual(model.proteinTarget?.range.preferredGrams, 165)
    }

    // MARK: - Weight source

    func testCurrentWeightPrefersARecordedWeighIn() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, goalWeightPounds: 168, fallbackWeightKilograms: 90)
        try saveWeight(in: database, pounds: 178.4)
        let model = makeModel(database: database)

        await model.load()

        let projection = try XCTUnwrap(model.projection)
        XCTAssertEqual(projection.currentPounds, 178.4, accuracy: 0.01, "A real weigh-in should beat the profile.")
    }

    /// Before any weigh-in syncs, the onboarding profile is the only weight there
    /// is. Using it means the projection appears immediately rather than after
    /// the first Health sync.
    func testCurrentWeightFallsBackToTheOnboardingProfile() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, goalWeightPounds: 168, fallbackWeightKilograms: 81)
        let model = makeModel(database: database)

        await model.load()

        let projection = try XCTUnwrap(model.projection)
        XCTAssertEqual(
            projection.currentPounds,
            81 * TargetWeightRange.poundsPerKilogram,
            accuracy: 0.01
        )
    }

    // MARK: - Projection

    func testProjectionDatesTheGoalFromTheCurrentPace() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, lossRate: 1.0, goalWeightPounds: 168)
        try saveWeight(in: database, pounds: 178)
        let model = makeModel(database: database)

        await model.load()

        let projection = try XCTUnwrap(model.projection)
        // 10 lb to lose at 1 lb/week is 10 weeks, or 70 days.
        let expected = calendar.date(byAdding: .day, value: 70, to: referenceDate)!
        XCTAssertEqual(
            projection.arrivesOn.timeIntervalSince1970,
            expected.timeIntervalSince1970,
            accuracy: 1
        )
    }

    func testAFasterPaceArrivesSooner() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, lossRate: 0.5, goalWeightPounds: 168)
        try saveWeight(in: database, pounds: 178)
        let model = makeModel(database: database)
        await model.load()
        let slow = try XCTUnwrap(model.projection).arrivesOn

        await model.setLossRate(2.0)

        let fast = try XCTUnwrap(model.projection).arrivesOn
        XCTAssertLessThan(fast, slow, "Doubling the pace must pull the projected date forward.")
    }

    func testProjectionIsAbsentWithoutAGoalWeight() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, goalWeightPounds: nil)
        try saveWeight(in: database, pounds: 178)
        let model = makeModel(database: database)

        await model.load()

        XCTAssertNil(model.projection)
    }

    func testProjectionIsAbsentWithoutAnyRecordedWeight() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, goalWeightPounds: 168)
        let model = makeModel(database: database)

        await model.load()

        XCTAssertNil(model.projection)
    }

    /// Someone at or under their goal has no date to project. Reporting one —
    /// or a negative duration — would be worse than saying nothing.
    func testProjectionIsAbsentOnceTheGoalIsReached() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, goalWeightPounds: 168)
        try saveWeight(in: database, pounds: 168)
        let model = makeModel(database: database)

        await model.load()

        XCTAssertNil(model.projection, "At goal weight there is nothing left to project.")
    }

    func testProjectionIsAbsentBelowTheGoalWeight() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, goalWeightPounds: 168)
        try saveWeight(in: database, pounds: 160)
        let model = makeModel(database: database)

        await model.load()

        XCTAssertNil(model.projection)
    }

    // MARK: - Changing the pace

    func testChangingThePacePersistsAcrossAReload() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, lossRate: 0.5)
        let model = makeModel(database: database)
        await model.load()

        await model.setLossRate(1.5)

        XCTAssertEqual(model.lossRatePoundsPerWeek, 1.5)
        let reloaded = makeModel(database: database)
        await reloaded.load()
        XCTAssertEqual(reloaded.lossRatePoundsPerWeek, 1.5, "The pace did not survive a reload.")
    }

    func testChangingThePaceLeavesOtherGoalSettingsIntact() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, lossRate: 0.5, units: .metric, goalWeightPounds: 170)
        let model = makeModel(database: database)
        await model.load()

        await model.setLossRate(2.0)

        let reloaded = makeModel(database: database)
        await reloaded.load()
        XCTAssertEqual(reloaded.displayUnits, .metric, "Saving a pace clobbered the unit preference.")
        XCTAssertEqual(reloaded.targetWeightRange?.preferredPounds ?? 0, 170, accuracy: 0.001)
    }

    /// The target engine rejects rates outside its supported band. Catching it
    /// here keeps the failure next to the control that caused it.
    func testAnUnsupportedPaceIsRejectedAndNotPersisted() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, lossRate: 1.0)
        let model = makeModel(database: database)
        await model.load()

        await model.setLossRate(5.0)

        XCTAssertEqual(model.lossRatePoundsPerWeek, 1.0, "An unsupported pace must not be applied.")
        XCTAssertNotNil(model.errorMessage)

        let reloaded = makeModel(database: database)
        await reloaded.load()
        XCTAssertEqual(reloaded.lossRatePoundsPerWeek, 1.0, "An unsupported pace reached the database.")
    }

    func testASuccessfulSaveClearsAPriorError() async throws {
        let database = try AppDatabase.inMemory()
        try saveGoals(in: database, lossRate: 1.0)
        let model = makeModel(database: database)
        await model.load()
        await model.setLossRate(99)
        XCTAssertNotNil(model.errorMessage)

        await model.setLossRate(1.5)

        XCTAssertNil(model.errorMessage)
    }

    func testEveryOfferedPaceIsAcceptedByTheTargetEngineBand() async throws {
        let database = try AppDatabase.inMemory()
        let model = makeModel(database: database)
        await model.load()

        for rate in model.availableLossRates {
            await model.setLossRate(rate)
            XCTAssertNil(model.errorMessage, "The UI offers \(rate) but the model rejected it.")
            XCTAssertEqual(model.lossRatePoundsPerWeek, rate)
        }
    }

    // MARK: - Adaptation rules

    /// The rules describe engine behaviour. They are reported, not toggled, so
    /// the list must stay stable and identifiable.
    func testAdaptationRulesDescribeCurrentEngineBehaviour() async throws {
        let model = makeModel(database: try AppDatabase.inMemory())

        let rules = model.adaptationRules

        XCTAssertEqual(rules.map(\.id), ["poor-sleep", "credit-training", "ease-up"])
        XCTAssertEqual(rules.first { $0.id == "credit-training" }?.isActive, false,
                       "Training burn is not credited back to targets by default.")
        XCTAssertEqual(rules.first { $0.id == "poor-sleep" }?.isActive, true)
    }
}
