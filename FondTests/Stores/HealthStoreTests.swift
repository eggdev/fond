import Foundation
import GRDB
import XCTest
@testable import Fond

/// Store behaviour for the metrics added to support the redesigned Today and
/// Trends screens. Everything here runs against a real migrated database.
final class HealthStoreTests: XCTestCase {
    private func makeStore() throws -> HealthStore {
        HealthStore(database: try AppDatabase.inMemory())
    }

    private func observation(
        metric: HealthMetric,
        value: Double,
        startAt: Date = Date(timeIntervalSince1970: 1_700_000_000),
        durationSeconds: Double = 3_600,
        localDay: String = "2026-07-24",
        subtype: String? = nil,
        bundle: String = HealthSource.appleHealthBundleIdentifier
    ) -> HealthObservation {
        HealthObservation(
            id: UUID(),
            metric: metric,
            startAt: startAt,
            endAt: startAt.addingTimeInterval(durationSeconds),
            value: value,
            canonicalUnit: metric.canonicalUnit,
            sourceBundle: bundle,
            localDay: localDay,
            subtype: subtype
        )
    }

    // MARK: - Round trips

    func testWorkoutSubtypeRoundTripsThroughTheDatabase() throws {
        let store = try makeStore()
        let saved = observation(metric: .workout, value: 2_700, subtype: "Strength training")

        try store.save(saved)

        let loaded = try store.observations(
            metric: .workout,
            fromLocalDay: "2026-07-24",
            throughLocalDay: "2026-07-24"
        )
        XCTAssertEqual(loaded, [saved], "The workout did not survive a round trip unchanged.")
        XCTAssertEqual(loaded.first?.subtype, "Strength training")
    }

    func testObservationsWithoutASubtypeRoundTripAsNil() throws {
        let store = try makeStore()
        let saved = observation(metric: .stepCount, value: 8_412)

        try store.save(saved)

        let loaded = try store.observations(
            metric: .stepCount,
            fromLocalDay: "2026-07-24",
            throughLocalDay: "2026-07-24"
        )
        XCTAssertEqual(loaded.first?.subtype, nil)
        XCTAssertEqual(loaded.first?.value, 8_412)
    }

    func testStepCountAndWorkoutEnergyPersistWithTheirCanonicalUnits() throws {
        let store = try makeStore()

        try store.save(observation(metric: .stepCount, value: 10_000))
        try store.save(observation(metric: .workoutEnergy, value: 415))

        let steps = try store.latestObservation(metric: .stepCount)
        let energy = try store.latestObservation(metric: .workoutEnergy)

        XCTAssertEqual(steps?.canonicalUnit, "count")
        XCTAssertEqual(energy?.canonicalUnit, "kcal")
    }

    // MARK: - Validation

    /// The store rejects a unit that does not match its metric. Without this a
    /// step count stored as kcal would silently corrupt every downstream total.
    func testSavingAMetricWithTheWrongUnitIsRejected() throws {
        let store = try makeStore()
        let wrong = HealthObservation(
            id: UUID(),
            metric: .stepCount,
            startAt: Date(timeIntervalSince1970: 1_700_000_000),
            endAt: Date(timeIntervalSince1970: 1_700_003_600),
            value: 5_000,
            canonicalUnit: "kcal",
            sourceBundle: HealthSource.appleHealthBundleIdentifier,
            localDay: "2026-07-24"
        )

        XCTAssertThrowsError(try store.save(wrong)) { error in
            XCTAssertEqual(error as? HealthStoreError, .nonCanonicalUnit)
        }
    }

    func testNegativeStepCountsAreRejected() throws {
        let store = try makeStore()

        XCTAssertThrowsError(try store.save(observation(metric: .stepCount, value: -1))) { error in
            XCTAssertEqual(error as? HealthStoreError, .invalidObservation)
        }
    }

    // MARK: - Metric isolation

    /// Duration and energy are separate metrics sharing an interval. A query for
    /// one must not return the other, or Today's card would double-count.
    func testWorkoutAndWorkoutEnergyAreQueriedIndependently() throws {
        let store = try makeStore()
        let start = Date(timeIntervalSince1970: 1_700_000_000)
        try store.save(observation(metric: .workout, value: 2_700, startAt: start, subtype: "Run"))
        try store.save(
            observation(
                metric: .workoutEnergy,
                value: 415,
                startAt: start,
                subtype: "Run"
            )
        )

        let durations = try store.observations(
            metric: .workout,
            fromLocalDay: "2026-07-24",
            throughLocalDay: "2026-07-24"
        )
        let energies = try store.observations(
            metric: .workoutEnergy,
            fromLocalDay: "2026-07-24",
            throughLocalDay: "2026-07-24"
        )

        XCTAssertEqual(durations.count, 1)
        XCTAssertEqual(durations.first?.value, 2_700)
        XCTAssertEqual(energies.count, 1)
        XCTAssertEqual(energies.first?.value, 415)
    }

    func testHasObservationsReportsPerMetric() throws {
        let store = try makeStore()
        try store.save(observation(metric: .stepCount, value: 6_000))

        XCTAssertTrue(try store.hasObservations(metric: .stepCount))
        XCTAssertFalse(try store.hasObservations(metric: .workoutEnergy))
    }

    // MARK: - Anchored sync

    /// Re-syncing the same workout must replace its rows rather than accumulate
    /// them. This is what makes the derived energy identifier load-bearing.
    func testReapplyingTheSameObservationReplacesRatherThanDuplicates() throws {
        let store = try makeStore()
        let identifier = UUID()
        let start = Date(timeIntervalSince1970: 1_700_000_000)

        func workout(duration: Double) -> HealthObservation {
            HealthObservation(
                id: identifier,
                metric: .workout,
                startAt: start,
                endAt: start.addingTimeInterval(duration),
                value: duration,
                canonicalUnit: HealthMetric.workout.canonicalUnit,
                sourceBundle: HealthSource.appleHealthBundleIdentifier,
                localDay: "2026-07-24",
                subtype: "Run"
            )
        }

        let anchor = Data("anchor".utf8)
        try store.apply(
            metric: .workout,
            batch: HealthChangeBatch(added: [workout(duration: 1_800)], deletedIDs: [], nextAnchor: anchor)
        )
        try store.apply(
            metric: .workout,
            batch: HealthChangeBatch(added: [workout(duration: 2_700)], deletedIDs: [], nextAnchor: anchor)
        )

        let stored = try store.observations(
            metric: .workout,
            fromLocalDay: "2026-07-24",
            throughLocalDay: "2026-07-24"
        )
        XCTAssertEqual(stored.count, 1, "The same workout was stored twice.")
        XCTAssertEqual(stored.first?.value, 2_700, "The re-sync did not update the duration.")
    }

    func testDeletingAWorkoutRemovesItFromTheStore() throws {
        let store = try makeStore()
        let saved = observation(metric: .workout, value: 1_800, subtype: "Run")
        let anchor = Data("anchor".utf8)
        try store.apply(
            metric: .workout,
            batch: HealthChangeBatch(added: [saved], deletedIDs: [], nextAnchor: anchor)
        )

        try store.apply(
            metric: .workout,
            batch: HealthChangeBatch(added: [], deletedIDs: [saved.id], nextAnchor: anchor)
        )

        XCTAssertFalse(try store.hasObservations(metric: .workout))
    }

    // MARK: - Derived identity

    /// The energy row hangs off the workout's UUID. The derivation has to be
    /// stable across runs, or every sync would insert a fresh duplicate.
    func testDerivedIdentifierIsDeterministic() {
        let source = UUID(uuidString: "6C2E7F1A-9B3D-4E5F-8A11-2B3C4D5E6F70")!

        XCTAssertEqual(
            HealthObservation.derivedIdentifier(from: source, metric: .workoutEnergy),
            HealthObservation.derivedIdentifier(from: source, metric: .workoutEnergy)
        )
    }

    func testDerivedIdentifierDiffersFromItsSourceAndAcrossMetrics() {
        let source = UUID()

        let energy = HealthObservation.derivedIdentifier(from: source, metric: .workoutEnergy)
        let workout = HealthObservation.derivedIdentifier(from: source, metric: .workout)

        XCTAssertNotEqual(energy, source, "The derived row would collide with its source on the primary key.")
        XCTAssertNotEqual(energy, workout)
    }

    func testDerivedIdentifiersDoNotCollideAcrossWorkouts() {
        let identifiers = (0..<500).map { _ in
            HealthObservation.derivedIdentifier(from: UUID(), metric: .workoutEnergy)
        }

        XCTAssertEqual(Set(identifiers).count, identifiers.count)
    }
}
