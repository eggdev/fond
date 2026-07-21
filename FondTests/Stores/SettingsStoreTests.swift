import Foundation
import XCTest
@testable import Fond

final class SettingsStoreTests: XCTestCase {
    func testCodableValueRoundTripsAndCanBeRemoved() throws {
        let store = SettingsStore(database: try AppDatabase.inMemory())
        let settings = GoalSettings(
            displayUnits: .metric,
            lossRatePoundsPerWeek: 1.25,
            fallbackProfile: HealthProfile(
                birthDate: Date(timeIntervalSince1970: 315_532_800),
                biologicalSex: .notSet,
                heightMeters: 1.78,
                weightKilograms: 81.5
            ),
            hasAcknowledgedAggressiveRate: true
        )

        try store.set(settings, for: "goals")
        XCTAssertEqual(try store.value(for: "goals", as: GoalSettings.self), settings)

        try store.removeValue(for: "goals")
        XCTAssertNil(try store.value(for: "goals", as: GoalSettings.self))
    }
}
