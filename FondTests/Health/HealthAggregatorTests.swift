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
