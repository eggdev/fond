import Foundation
import XCTest
@testable import Fond

/// The five pinned Trends cards, driven through real stores against a real
/// in-memory database.
@MainActor
final class TrendsMetricCardTests: XCTestCase {
    private let throughDay = "2026-07-24"

    private var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "UTC")!
        return calendar
    }

    private func makeModel(database: AppDatabase) -> TrendsViewModel {
        TrendsViewModel(
            targetStore: TargetStore(database: database),
            throughLocalDay: throughDay,
            calendar: calendar,
            now: { Date(timeIntervalSince1970: 1_784_000_000) }
        )
    }

    private func logMeal(
        in database: AppDatabase,
        on localDay: String,
        calories: Double,
        protein: Double
    ) throws {
        try MealStore(database: database).saveConfirmed(
            Meal(
                id: UUID(),
                consumedAt: Date(timeIntervalSince1970: 1_784_000_000),
                localDay: localDay,
                mode: .manual,
                state: .confirmed,
                items: [
                    MealItem(
                        id: UUID(),
                        name: "Meal",
                        amount: 1,
                        unit: "serving",
                        calories: calories,
                        proteinGrams: protein,
                        confidence: .high
                    )
                ],
                confirmedAt: Date(timeIntervalSince1970: 1_784_000_000)
            )
        )
    }

    /// `durationSeconds` must match `value` for interval-derived metrics: the
    /// aggregator computes sleep from the observation's span, not its scalar.
    private func saveHealth(
        in database: AppDatabase,
        metric: HealthMetric,
        value: Double,
        localDay: String,
        durationSeconds: Double = 3_600
    ) throws {
        let start = try XCTUnwrap(LocalDay.date(for: localDay, calendar: calendar))
        try HealthStore(database: database).save(
            HealthObservation(
                id: UUID(),
                metric: metric,
                startAt: start,
                endAt: start.addingTimeInterval(durationSeconds),
                value: value,
                canonicalUnit: metric.canonicalUnit,
                sourceBundle: HealthSource.appleHealthBundleIdentifier,
                localDay: localDay
            )
        )
    }

    private func card(_ kind: TrendMetricCard.Kind, in model: TrendsViewModel) throws -> TrendMetricCard {
        try XCTUnwrap(model.pinnedMetrics.first { $0.kind == kind })
    }

    // MARK: - Presence

    func testTheFiveDesignedCardsArePinnedInOrder() async throws {
        let model = makeModel(database: try AppDatabase.inMemory())

        await model.load()

        XCTAssertEqual(
            model.pinnedMetrics.map(\.kind),
            [.energy, .protein, .weight, .sleep, .steps]
        )
    }

    // MARK: - Empty state

    /// A card with no data says so once. Pairing "No readings yet" with a
    /// "0-day average" qualifier states the same absence twice and reads like a
    /// broken calculation.
    func testACardWithNoReadingsCarriesNoValueAndNoQualifier() async throws {
        let model = makeModel(database: try AppDatabase.inMemory())

        await model.load()

        for metric in model.pinnedMetrics {
            XCTAssertNil(metric.value, "\(metric.title) invented a value with no data behind it.")
            XCTAssertTrue(metric.qualifier.isEmpty, "\(metric.title) shows \"\(metric.qualifier)\" with no data.")
        }
    }

    // MARK: - Values

    func testEnergyAndProteinReportAveragesAcrossDaysWithData() async throws {
        let database = try AppDatabase.inMemory()
        try logMeal(in: database, on: "2026-07-23", calories: 2_000, protein: 100)
        try logMeal(in: database, on: throughDay, calories: 2_400, protein: 140)
        let model = makeModel(database: database)

        await model.load()

        XCTAssertEqual(try card(.energy, in: model).value, "2,200", "Energy should average the two logged days.")
        XCTAssertEqual(try card(.protein, in: model).value, "120")
        XCTAssertEqual(try card(.energy, in: model).qualifier, "2-day average")
    }

    /// Weight reports the most recent reading, not an average — an average weight
    /// over two weeks is not a number anyone acts on.
    func testWeightReportsTheLatestReadingRatherThanAnAverage() async throws {
        let database = try AppDatabase.inMemory()
        try saveHealth(in: database, metric: .bodyMass, value: 82, localDay: "2026-07-20")
        try saveHealth(in: database, metric: .bodyMass, value: 81, localDay: throughDay)
        let model = makeModel(database: database)

        await model.load()

        let weight = try card(.weight, in: model)
        XCTAssertEqual(weight.qualifier, "Latest")
        let pounds = try XCTUnwrap(Double(weight.value?.replacingOccurrences(of: ",", with: "") ?? ""))
        XCTAssertEqual(pounds, 81 * TargetWeightRange.poundsPerKilogram, accuracy: 0.2)
    }

    func testStepsAverageOnlyTheDaysThatHaveReadings() async throws {
        let database = try AppDatabase.inMemory()
        try saveHealth(in: database, metric: .stepCount, value: 8_000, localDay: "2026-07-23")
        try saveHealth(in: database, metric: .stepCount, value: 12_000, localDay: throughDay)
        let model = makeModel(database: database)

        await model.load()

        XCTAssertEqual(try card(.steps, in: model).value, "10,000")
        XCTAssertEqual(try card(.steps, in: model).qualifier, "2-day average")
    }

    func testSleepConvertsSecondsToHours() async throws {
        let database = try AppDatabase.inMemory()
        try saveHealth(
            in: database,
            metric: .sleep,
            value: 7.5 * 3_600,
            localDay: throughDay,
            durationSeconds: 7.5 * 3_600
        )
        let model = makeModel(database: database)

        await model.load()

        XCTAssertEqual(try card(.sleep, in: model).value, "7.5")
    }

    // MARK: - Series

    /// Every series has one slot per calendar day in the window, so a day with no
    /// reading stays a hole. Compacting the gaps away would imply a continuity
    /// that was never measured.
    func testEverySeriesHasOneSlotPerDayWithGapsPreserved() async throws {
        let database = try AppDatabase.inMemory()
        try logMeal(in: database, on: throughDay, calories: 2_000, protein: 100)
        let model = makeModel(database: database)

        await model.load()

        for metric in model.pinnedMetrics {
            XCTAssertEqual(metric.points.count, 14, "\(metric.title) does not cover the whole window.")
        }
        let energy = try card(.energy, in: model)
        XCTAssertEqual(energy.points.compactMap { $0 }.count, 1, "Only the logged day should carry a value.")
        XCTAssertNil(energy.points.first ?? nil, "Days before the first entry must stay empty, not zero.")
        XCTAssertEqual(energy.points.last ?? nil, 2_000)
    }

    // MARK: - Styling

    /// The handoff fixes a shape per metric: lines for continuous series, bars
    /// for nightly sleep where a missing night must be visible as a gap.
    func testSleepUsesBarsAndTheContinuousMetricsUseLines() async throws {
        let model = makeModel(database: try AppDatabase.inMemory())

        await model.load()

        guard case .bars = try card(.sleep, in: model).style else {
            return XCTFail("Sleep should render as bars so missing nights read as gaps.")
        }
        for kind in [TrendMetricCard.Kind.energy, .protein, .weight, .steps] {
            guard case .line = try card(kind, in: model).style else {
                return XCTFail("\(kind.rawValue) should render as a line.")
            }
        }
    }

    func testEachMetricKeepsItsOwnIdentity() async throws {
        let model = makeModel(database: try AppDatabase.inMemory())

        await model.load()

        XCTAssertEqual(Set(model.pinnedMetrics.map(\.id)).count, model.pinnedMetrics.count)
    }
}
