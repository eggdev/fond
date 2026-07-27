import Foundation
import GRDB
import HealthKit
import XCTest
@testable import Fond

final class HealthAggregatorTests: XCTestCase {
    func testMetricsDeclareCanonicalUnits() {
        XCTAssertEqual(HealthMetric.bodyMass.canonicalUnit, "kg")
        XCTAssertEqual(HealthMetric.bodyFatPercentage.canonicalUnit, "ratio")
        XCTAssertEqual(HealthMetric.height.canonicalUnit, "m")
        XCTAssertEqual(HealthMetric.basalEnergy.canonicalUnit, "kcal")
        XCTAssertEqual(HealthMetric.activeEnergy.canonicalUnit, "kcal")
        XCTAssertEqual(HealthMetric.workout.canonicalUnit, "s")
        XCTAssertEqual(HealthMetric.sleep.canonicalUnit, "s")
    }

    func testHealthKitQuantitiesConvertImperialAndMetricValuesToCanonicalUnits() throws {
        let pounds = HKQuantity(unit: .pound(), doubleValue: 180)
        let kilograms = HKQuantity(unit: .gramUnit(with: .kilo), doubleValue: 81.6466266)
        let inches = HKQuantity(unit: .inch(), doubleValue: 70)
        let percent = HKQuantity(unit: .percent(), doubleValue: 0.23)
        let kilojoules = HKQuantity(unit: .jouleUnit(with: .kilo), doubleValue: 2_092)

        XCTAssertEqual(try HealthKitClient.canonicalValue(for: pounds, metric: .bodyMass), 81.6466266, accuracy: 0.0001)
        XCTAssertEqual(try HealthKitClient.canonicalValue(for: kilograms, metric: .bodyMass), 81.6466266, accuracy: 0.0001)
        XCTAssertEqual(try HealthKitClient.canonicalValue(for: inches, metric: .height), 1.778, accuracy: 0.0001)
        XCTAssertEqual(try HealthKitClient.canonicalValue(for: percent, metric: .bodyFatPercentage), 0.23, accuracy: 0.0001)
        XCTAssertEqual(try HealthKitClient.canonicalValue(for: kilojoules, metric: .activeEnergy), 500, accuracy: 0.1)
    }

    func testStoreRejectsNonCanonicalUnitRatherThanPersistingAmbiguousData() throws {
        let store = HealthStore(database: try AppDatabase.inMemory())
        let pounds = HealthObservation(
            id: UUID(),
            metric: .bodyMass,
            startAt: Date(timeIntervalSince1970: 1_700_000_000),
            endAt: Date(timeIntervalSince1970: 1_700_000_000),
            value: 180,
            canonicalUnit: "lb",
            sourceBundle: "com.withings.wiScaleNG",
            localDay: "2026-01-01"
        )

        XCTAssertThrowsError(try store.apply(metric: .bodyMass, batch: HealthChangeBatch(
            added: [pounds],
            deletedIDs: [],
            nextAnchor: Data("anchor".utf8)
        ))) { error in
            XCTAssertEqual(error as? HealthStoreError, .nonCanonicalUnit)
        }
    }

    func testPreferredEnergySourcePreventsDuplicatedActiveEnergy() {
        let apple = energyObservation(
            metric: .activeEnergy,
            value: 420,
            source: HealthSource.appleHealthBundleIdentifier.lowercased(),
            start: 0,
            end: 3_600,
            sourceDevice: "Watch6,4|watch-local-id"
        )
        let duplicate = energyObservation(
            metric: .activeEnergy,
            value: 420,
            source: "com.thirdparty.fitness",
            start: 0,
            end: 3_600
        )
        let aggregator = HealthAggregator(
            calendar: utcCalendarForAggregates(),
            preferredSourceBundles: [.activeEnergy: HealthSource.appleHealthBundleIdentifier.uppercased()]
        )

        let daily = aggregator.dailyAggregates(from: [apple, duplicate])

        XCTAssertEqual(daily, [DailyHealthAggregate(
            localDay: "1970-01-01",
            activeEnergyKilocalories: 420,
            basalEnergyKilocalories: nil,
            sleepSeconds: nil,
            workoutSeconds: nil,
            bodyMassKilograms: nil,
            bodyFatRatio: nil,
            heightMeters: nil
        )])
    }

    func testSameBundleDifferentDevicesDoNotDoubleCountOverlappingEnergy() {
        let watch = energyObservation(
            metric: .activeEnergy,
            value: 420,
            source: HealthSource.appleHealthBundleIdentifier,
            start: 0,
            end: 3_600,
            sourceDevice: "Watch6,4|watch-local-id"
        )
        let phone = energyObservation(
            metric: .activeEnergy,
            value: 390,
            source: HealthSource.appleHealthBundleIdentifier.lowercased(),
            start: 0,
            end: 3_600,
            sourceDevice: "iPhone17,1|phone-local-id"
        )
        let aggregator = HealthAggregator(
            calendar: utcCalendarForAggregates(),
            preferredSourceBundles: [.activeEnergy: HealthSource.appleHealthBundleIdentifier]
        )

        let daily = aggregator.dailyAggregates(from: [watch, phone])

        XCTAssertEqual(daily[0].activeEnergyKilocalories, 420)
    }

    func testDisjointSamplesWithinSelectedEnergyDeviceRemainAdditive() {
        let watchMorning = energyObservation(
            metric: .activeEnergy,
            value: 100,
            source: HealthSource.appleHealthBundleIdentifier,
            start: 0,
            end: 1_800,
            sourceDevice: "Watch6,4|watch-local-id"
        )
        let watchAfternoon = energyObservation(
            metric: .activeEnergy,
            value: 150,
            source: HealthSource.appleHealthBundleIdentifier,
            start: 1_800,
            end: 3_600,
            sourceDevice: "Watch6,4|watch-local-id"
        )
        let phone = energyObservation(
            metric: .activeEnergy,
            value: 200,
            source: HealthSource.appleHealthBundleIdentifier,
            start: 0,
            end: 3_600,
            sourceDevice: "iPhone17,1|phone-local-id"
        )
        let aggregator = HealthAggregator(
            calendar: utcCalendarForAggregates(),
            preferredSourceBundles: [.activeEnergy: HealthSource.appleHealthBundleIdentifier]
        )

        let daily = aggregator.dailyAggregates(from: [watchMorning, watchAfternoon, phone])

        XCTAssertEqual(daily[0].activeEnergyKilocalories, 250)
    }

    func testSourceDeviceRoundTripsThroughHealthStore() throws {
        let sample = energyObservation(
            metric: .activeEnergy,
            value: 120,
            source: HealthSource.appleHealthBundleIdentifier,
            start: 0,
            end: 1_800,
            sourceDevice: "Watch6,4|watch-local-id"
        )
        let store = HealthStore(database: try AppDatabase.inMemory())

        try store.apply(metric: .activeEnergy, batch: HealthChangeBatch(
            added: [sample],
            deletedIDs: [],
            nextAnchor: Data("anchor".utf8)
        ))

        XCTAssertEqual(
            try store.observations(metric: .activeEnergy, from: .distantPast, through: .distantFuture),
            [sample]
        )
    }

    func testV1HealthRowsMigrateWithStableLegacySourceStream() throws {
        let queue = try DatabaseQueue()
        let migrator = Migrations.migrator
        try migrator.migrate(queue, upTo: "v1")
        let id = UUID()
        try queue.write { db in
            try db.execute(
                sql: """
                INSERT INTO healthObservations
                    (id, metric, startAt, endAt, value, unit, sourceBundle, localDay)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                arguments: [
                    id.uuidString,
                    HealthMetric.activeEnergy.rawValue,
                    Date(timeIntervalSince1970: 0),
                    Date(timeIntervalSince1970: 1_800),
                    120,
                    HealthMetric.activeEnergy.canonicalUnit,
                    HealthSource.appleHealthBundleIdentifier,
                    "1970-01-01"
                ]
            )
        }
        try migrator.migrate(queue)
        let store = HealthStore(database: AppDatabase(writer: queue))

        let migrated = try XCTUnwrap(store.observations(
            metric: .activeEnergy,
            from: .distantPast,
            through: .distantFuture
        ).first)

        XCTAssertEqual(migrated.id, id)
        XCTAssertEqual(migrated.sourceDevice, "bundle:com.apple.health")
    }

    func testPreferredOuraSleepWinsAndOverlappingIntervalsMerge() {
        let calendar = utcCalendarForAggregates()
        let base = Date(timeIntervalSince1970: 1_767_139_200)
        let observations = [
            sleepObservation(source: "com.ouraring.oura", start: base, end: base.addingTimeInterval(4 * 3_600)),
            sleepObservation(source: "com.ouraring.oura", start: base.addingTimeInterval(3 * 3_600), end: base.addingTimeInterval(8 * 3_600)),
            sleepObservation(source: "com.apple.health", start: base, end: base.addingTimeInterval(9 * 3_600)),
            sleepObservation(source: "com.apple.health", start: base.addingTimeInterval(2 * 3_600), end: base.addingTimeInterval(7 * 3_600))
        ]
        let aggregator = HealthAggregator(
            calendar: calendar,
            preferredSourceBundles: [.sleep: "com.ouraring.oura"]
        )

        let daily = aggregator.dailyAggregates(from: observations)

        XCTAssertEqual(daily.count, 1)
        XCTAssertEqual(daily[0].sleepSeconds, 8 * 3_600)
    }

    func testSleepFallsBackToSingleSourceWithGreatestMergedCoverage() {
        let base = Date(timeIntervalSince1970: 1_767_139_200)
        let observations = [
            sleepObservation(source: "apple", start: base, end: base.addingTimeInterval(6 * 3_600)),
            sleepObservation(source: "apple", start: base.addingTimeInterval(5 * 3_600), end: base.addingTimeInterval(7 * 3_600)),
            sleepObservation(source: "ring", start: base, end: base.addingTimeInterval(8 * 3_600))
        ]
        let aggregator = HealthAggregator(calendar: utcCalendarForAggregates())

        let daily = aggregator.dailyAggregates(from: observations)

        XCTAssertEqual(daily[0].sleepSeconds, 8 * 3_600)
    }

    func testMissingBasalEnergyStaysUnavailableRatherThanBecomingZero() {
        let active = energyObservation(metric: .activeEnergy, value: 500, source: "apple", start: 0, end: 100)
        let daily = HealthAggregator(calendar: utcCalendarForAggregates()).dailyAggregates(from: [active])

        XCTAssertEqual(daily[0].activeEnergyKilocalories, 500)
        XCTAssertNil(daily[0].basalEnergyKilocalories)
    }

    func testLatestWithingsWeightAndInBodyBodyFatPopulateBodyComposition() {
        let observations = [
            HealthObservation(
                id: UUID(), metric: .bodyMass,
                startAt: Date(timeIntervalSince1970: 100), endAt: Date(timeIntervalSince1970: 100),
                value: 82, canonicalUnit: "kg",
                sourceBundle: "com.apple.Health", localDay: "1970-01-01"
            ),
            HealthObservation(
                id: UUID(), metric: .bodyMass,
                startAt: Date(timeIntervalSince1970: 200), endAt: Date(timeIntervalSince1970: 200),
                value: 81.5, canonicalUnit: "kg",
                sourceBundle: "com.withings.wiScaleNG", localDay: "1970-01-01"
            ),
            HealthObservation(
                id: UUID(), metric: .bodyFatPercentage,
                startAt: Date(timeIntervalSince1970: 200), endAt: Date(timeIntervalSince1970: 200),
                value: 0.22, canonicalUnit: "ratio",
                sourceBundle: "com.inbody.app", localDay: "1970-01-01"
            )
        ]

        let daily = HealthAggregator(calendar: utcCalendarForAggregates()).dailyAggregates(from: observations)

        XCTAssertEqual(daily[0].bodyMassKilograms, 81.5)
        XCTAssertEqual(daily[0].bodyFatRatio, 0.22)
    }

    func testBaselineUsesLatest28ValidCompletedDays() {
        var daily: [DailyHealthAggregate] = []
        for day in 1...30 {
            daily.append(DailyHealthAggregate(
                localDay: String(format: "2026-01-%02d", day),
                activeEnergyKilocalories: Double(day),
                basalEnergyKilocalories: 1_000 + Double(day),
                sleepSeconds: nil,
                workoutSeconds: nil,
                bodyMassKilograms: nil,
                bodyFatRatio: nil,
                heightMeters: nil
            ))
        }
        daily.append(DailyHealthAggregate(
            localDay: "2026-01-31",
            activeEnergyKilocalories: 10_000,
            basalEnergyKilocalories: 10_000,
            sleepSeconds: nil,
            workoutSeconds: nil,
            bodyMassKilograms: nil,
            bodyFatRatio: nil,
            heightMeters: nil
        ))
        let aggregator = HealthAggregator(calendar: utcCalendarForAggregates())

        let baseline = aggregator.baseline(from: daily, currentLocalDay: "2026-01-31")

        XCTAssertEqual(baseline?.validDayCount, 28)
        XCTAssertEqual(baseline?.activeEnergyKilocalories, 16.5)
        XCTAssertEqual(baseline?.basalEnergyKilocalories, 1_016.5)
        XCTAssertEqual(baseline?.maintenanceEnergyKilocalories, 1_033)
    }

    func testBaselineUsesMediansSoOneOutlierDoesNotDistortTargetInputs() throws {
        let days = [
            DailyHealthAggregate(
                localDay: "2026-01-01",
                activeEnergyKilocalories: 400,
                basalEnergyKilocalories: 1_600,
                sleepSeconds: nil,
                workoutSeconds: nil,
                bodyMassKilograms: nil,
                bodyFatRatio: nil,
                heightMeters: nil
            ),
            DailyHealthAggregate(
                localDay: "2026-01-02",
                activeEnergyKilocalories: 500,
                basalEnergyKilocalories: 1_700,
                sleepSeconds: nil,
                workoutSeconds: nil,
                bodyMassKilograms: nil,
                bodyFatRatio: nil,
                heightMeters: nil
            ),
            DailyHealthAggregate(
                localDay: "2026-01-03",
                activeEnergyKilocalories: 5_000,
                basalEnergyKilocalories: 5_000,
                sleepSeconds: nil,
                workoutSeconds: nil,
                bodyMassKilograms: nil,
                bodyFatRatio: nil,
                heightMeters: nil
            )
        ]

        let baseline = try XCTUnwrap(
            HealthAggregator(calendar: utcCalendarForAggregates()).baseline(
                from: days,
                currentLocalDay: "2026-01-04"
            )
        )

        XCTAssertEqual(baseline.activeEnergyKilocalories, 500)
        XCTAssertEqual(baseline.basalEnergyKilocalories, 1_700)
        XCTAssertEqual(baseline.maintenanceEnergyKilocalories, 2_200)
    }

    func testBaselineSkipsDaysMissingEitherEnergyComponent() {
        let complete = DailyHealthAggregate(
            localDay: "2026-01-01",
            activeEnergyKilocalories: 500,
            basalEnergyKilocalories: 1_700,
            sleepSeconds: nil,
            workoutSeconds: nil,
            bodyMassKilograms: nil,
            bodyFatRatio: nil,
            heightMeters: nil
        )
        let missingBasal = DailyHealthAggregate(
            localDay: "2026-01-02",
            activeEnergyKilocalories: 600,
            basalEnergyKilocalories: nil,
            sleepSeconds: nil,
            workoutSeconds: nil,
            bodyMassKilograms: nil,
            bodyFatRatio: nil,
            heightMeters: nil
        )

        let baseline = HealthAggregator(calendar: utcCalendarForAggregates()).baseline(
            from: [complete, missingBasal],
            currentLocalDay: "2026-01-03"
        )

        XCTAssertEqual(baseline?.validDayCount, 1)
        XCTAssertEqual(baseline?.maintenanceEnergyKilocalories, 2_200)
    }

    func testSleepDurationsRespectDaylightSavingUTCIntervalsAndExplicitLocalDay() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try XCTUnwrap(TimeZone(identifier: "America/Los_Angeles"))
        let springStart = try XCTUnwrap(calendar.date(from: DateComponents(year: 2026, month: 3, day: 8)))
        let springEnd = try XCTUnwrap(calendar.date(byAdding: .day, value: 1, to: springStart))
        let fallStart = try XCTUnwrap(calendar.date(from: DateComponents(year: 2026, month: 11, day: 1)))
        let fallEnd = try XCTUnwrap(calendar.date(byAdding: .day, value: 1, to: fallStart))
        let observations = [
            HealthObservation(
                id: UUID(), metric: .sleep, startAt: springStart, endAt: springEnd,
                value: springEnd.timeIntervalSince(springStart), canonicalUnit: "s",
                sourceBundle: "oura", localDay: "2026-03-08"
            ),
            HealthObservation(
                id: UUID(), metric: .sleep, startAt: fallStart, endAt: fallEnd,
                value: fallEnd.timeIntervalSince(fallStart), canonicalUnit: "s",
                sourceBundle: "oura", localDay: "2026-11-01"
            )
        ]

        let daily = HealthAggregator(calendar: calendar).dailyAggregates(from: observations)

        XCTAssertEqual(daily.first { $0.localDay == "2026-03-08" }?.sleepSeconds, 23 * 3_600)
        XCTAssertEqual(daily.first { $0.localDay == "2026-11-01" }?.sleepSeconds, 25 * 3_600)
    }

    // MARK: - Steps

    func testStepCountAndWorkoutEnergyDeclareCanonicalUnits() {
        XCTAssertEqual(HealthMetric.stepCount.canonicalUnit, "count")
        XCTAssertEqual(HealthMetric.workoutEnergy.canonicalUnit, "kcal")
    }

    func testHealthKitStepQuantitiesConvertToACount() throws {
        let steps = HKQuantity(unit: .count(), doubleValue: 8_412)

        XCTAssertEqual(try HealthKitClient.canonicalValue(for: steps, metric: .stepCount), 8_412, accuracy: 0.0001)
    }

    /// Health delivers steps as many small samples across a day. The card shows
    /// one number, so the aggregate has to be their sum.
    func testDailyStepsSumEveryIntervalInTheDay() {
        let base = Date(timeIntervalSince1970: 1_700_000_000)
        let observations = (0..<6).map { index in
            HealthObservation(
                id: UUID(), metric: .stepCount,
                startAt: base.addingTimeInterval(Double(index) * 3_600),
                endAt: base.addingTimeInterval(Double(index) * 3_600 + 3_600),
                value: 1_000, canonicalUnit: "count",
                sourceBundle: HealthSource.appleHealthBundleIdentifier, localDay: "2026-07-24"
            )
        }

        let daily = HealthAggregator().dailyAggregates(from: observations)

        XCTAssertEqual(daily.first { $0.localDay == "2026-07-24" }?.stepCount, 6_000)
    }

    func testDaysWithoutStepDataReportNoStepCount() {
        let observations = [
            HealthObservation(
                id: UUID(), metric: .bodyMass,
                startAt: Date(timeIntervalSince1970: 1_700_000_000),
                endAt: Date(timeIntervalSince1970: 1_700_000_000),
                value: 81.5, canonicalUnit: "kg",
                sourceBundle: HealthSource.appleHealthBundleIdentifier, localDay: "2026-07-24"
            )
        ]

        let daily = HealthAggregator().dailyAggregates(from: observations)

        XCTAssertNil(daily.first?.stepCount, "A day with no step samples must read as absent, not zero.")
    }

    // MARK: - Recorded workouts

    private func workoutPair(
        start: TimeInterval,
        durationSeconds: Double,
        activity: String?,
        energy: Double?,
        localDay: String = "2026-07-24"
    ) -> [HealthObservation] {
        let startAt = Date(timeIntervalSince1970: start)
        let endAt = startAt.addingTimeInterval(durationSeconds)
        var observations = [
            HealthObservation(
                id: UUID(), metric: .workout, startAt: startAt, endAt: endAt,
                value: durationSeconds, canonicalUnit: "s",
                sourceBundle: HealthSource.appleHealthBundleIdentifier,
                localDay: localDay, subtype: activity
            )
        ]
        if let energy {
            observations.append(HealthObservation(
                id: UUID(), metric: .workoutEnergy, startAt: startAt, endAt: endAt,
                value: energy, canonicalUnit: "kcal",
                sourceBundle: HealthSource.appleHealthBundleIdentifier,
                localDay: localDay, subtype: activity
            ))
        }
        return observations
    }

    func testWorkoutEnergyPairsWithTheDurationSharingItsInterval() {
        let observations = workoutPair(
            start: 1_700_000_000, durationSeconds: 2_700, activity: "Strength training", energy: 415
        )

        let workouts = HealthAggregator().recordedWorkouts(from: observations)

        XCTAssertEqual(workouts.count, 1)
        XCTAssertEqual(workouts.first?.activityName, "Strength training")
        XCTAssertEqual(workouts.first?.durationSeconds, 2_700)
        XCTAssertEqual(workouts.first?.energyKilocalories, 415)
    }

    /// The card must be able to say "no burn recorded" rather than "burned zero".
    func testWorkoutWithoutEnergyKeepsANilBurnRatherThanZero() {
        let observations = workoutPair(
            start: 1_700_000_000, durationSeconds: 1_800, activity: "Yoga", energy: nil
        )

        let workouts = HealthAggregator().recordedWorkouts(from: observations)

        XCTAssertEqual(workouts.count, 1, "A workout with no energy sample must still appear.")
        XCTAssertNil(workouts.first?.energyKilocalories)
        XCTAssertNotEqual(workouts.first?.energyKilocalories, 0)
    }

    /// Two sessions on one day must not swap or share their energy figures.
    func testEnergyIsMatchedToTheCorrectSessionWhenADayHasSeveral() {
        let morning = workoutPair(start: 1_700_000_000, durationSeconds: 2_700, activity: "Run", energy: 415)
        let evening = workoutPair(start: 1_700_040_000, durationSeconds: 1_800, activity: "Yoga", energy: 96)

        let workouts = HealthAggregator().recordedWorkouts(from: morning + evening)

        XCTAssertEqual(workouts.map(\.activityName), ["Run", "Yoga"], "Workouts must be ordered by start time.")
        XCTAssertEqual(workouts.map(\.energyKilocalories), [415, 96])
        XCTAssertEqual(workouts.map(\.durationSeconds), [2_700, 1_800])
    }

    func testAWorkoutWithNoActivityTypeStillResolves() {
        let observations = workoutPair(
            start: 1_700_000_000, durationSeconds: 900, activity: nil, energy: 60
        )

        let workouts = HealthAggregator().recordedWorkouts(from: observations)

        XCTAssertEqual(workouts.count, 1)
        XCTAssertNil(workouts.first?.activityName)
        XCTAssertEqual(workouts.first?.energyKilocalories, 60)
    }

    func testNonWorkoutObservationsAreIgnoredWhenBuildingSessions() {
        let observations = workoutPair(
            start: 1_700_000_000, durationSeconds: 2_700, activity: "Run", energy: 415
        ) + [
            HealthObservation(
                id: UUID(), metric: .stepCount,
                startAt: Date(timeIntervalSince1970: 1_700_000_000),
                endAt: Date(timeIntervalSince1970: 1_700_003_600),
                value: 4_000, canonicalUnit: "count",
                sourceBundle: HealthSource.appleHealthBundleIdentifier, localDay: "2026-07-24"
            )
        ]

        XCTAssertEqual(HealthAggregator().recordedWorkouts(from: observations).count, 1)
    }

    /// Workout duration continues to feed the daily aggregate. Adding the energy
    /// metric must not change what `workoutSeconds` reports.
    func testWorkoutEnergyDoesNotLeakIntoDailyWorkoutSeconds() {
        let observations = workoutPair(
            start: 1_700_000_000, durationSeconds: 2_700, activity: "Run", energy: 415
        )

        let daily = HealthAggregator().dailyAggregates(from: observations)

        XCTAssertEqual(daily.first?.workoutSeconds, 2_700)
    }

    // MARK: - Sync surface

    /// `workoutEnergy` comes out of workout samples. Querying it independently
    /// over active energy would double-count every workout.
    func testWorkoutEnergyIsNotSyncedIndependently() {
        XCTAssertFalse(HealthMetric.independentlySynced.contains(.workoutEnergy))
        XCTAssertTrue(HealthMetric.independentlySynced.contains(.workout))
        XCTAssertTrue(HealthMetric.independentlySynced.contains(.stepCount))
        XCTAssertEqual(HealthMetric.independentlySynced.count, HealthMetric.allCases.count - 1)
    }

    func testEveryIndependentlySyncedMetricResolvesAHealthKitType() throws {
        for metric in HealthMetric.independentlySynced {
            XCTAssertNoThrow(
                try HealthKitClient.sampleType(for: metric),
                "\(metric.rawValue) has no HealthKit sample type and would never sync."
            )
        }
    }

    func testStepCountMapsToTheStepCountQuantityType() throws {
        XCTAssertEqual(
            try HealthKitClient.sampleType(for: .stepCount),
            HKObjectType.quantityType(forIdentifier: .stepCount)
        )
    }

    // MARK: - Activity names

    func testCommonActivityTypesGetReadableNames() {
        XCTAssertEqual(HKWorkoutActivityType.running.fondDisplayName, "Run")
        XCTAssertEqual(HKWorkoutActivityType.traditionalStrengthTraining.fondDisplayName, "Strength training")
        XCTAssertEqual(HKWorkoutActivityType.highIntensityIntervalTraining.fondDisplayName, "HIIT")
        XCTAssertEqual(HKWorkoutActivityType.yoga.fondDisplayName, "Yoga")
    }

    /// An unmapped activity falls back to a readable word, never a raw code.
    func testUnmappedActivityTypesFallBackToAGenericName() {
        XCTAssertEqual(HKWorkoutActivityType.fishing.fondDisplayName, "Workout")
        XCTAssertEqual(HKWorkoutActivityType.curling.fondDisplayName, "Workout")
    }

    func testNoActivityNameIsEmptyOrNumeric() {
        let types: [HKWorkoutActivityType] = [
            .running, .walking, .cycling, .swimming, .yoga, .boxing,
            .traditionalStrengthTraining, .other, .fishing
        ]

        for type in types {
            let name = type.fondDisplayName
            XCTAssertFalse(name.isEmpty)
            XCTAssertNil(Int(name), "\(name) reads as a raw code rather than a name.")
        }
    }
}

private func energyObservation(
    metric: HealthMetric,
    value: Double,
    source: String,
    start: TimeInterval,
    end: TimeInterval,
    sourceDevice: String = "fixture-device"
) -> HealthObservation {
    HealthObservation(
        id: UUID(),
        metric: metric,
        startAt: Date(timeIntervalSince1970: start),
        endAt: Date(timeIntervalSince1970: end),
        value: value,
        canonicalUnit: metric.canonicalUnit,
        sourceBundle: source,
        sourceDevice: sourceDevice,
        localDay: "1970-01-01"
    )
}

private func sleepObservation(source: String, start: Date, end: Date) -> HealthObservation {
    HealthObservation(
        id: UUID(),
        metric: .sleep,
        startAt: start,
        endAt: end,
        value: end.timeIntervalSince(start),
        canonicalUnit: HealthMetric.sleep.canonicalUnit,
        sourceBundle: source,
        localDay: "2026-01-01"
    )
}

private func utcCalendarForAggregates() -> Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(secondsFromGMT: 0)!
    return calendar
}
