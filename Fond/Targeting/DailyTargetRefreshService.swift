import Foundation

struct DailyTargetRefreshService: Sendable {
    private let targetStore: TargetStore
    private let settingsStore: SettingsStore
    private let calendar: Calendar

    init(
        targetStore: TargetStore,
        settingsStore: SettingsStore,
        calendar: Calendar = .current
    ) {
        self.targetStore = targetStore
        self.settingsStore = settingsStore
        self.calendar = calendar
    }

    @discardableResult
    func refresh(from snapshot: HealthSyncSnapshot, now: Date) throws -> DailyTarget? {
        let localDay = LocalDay.identifier(for: now, calendar: calendar)
        let goals = try settingsStore.value(for: GoalSettings.settingsKey, as: GoalSettings.self)
        let currentDay = snapshot.dailyAggregates.first { $0.localDay == localDay }
        let latestWeightKilograms = latestWeight(in: snapshot) ?? goals?.fallbackProfile?.weightKilograms
        return try targetStore.refreshTarget(onOrBefore: localDay) { base in
            TargetEngine.refreshDailyTarget(
                base,
                input: TargetEngine.DailyRefreshInput(
                    localDay: localDay,
                    lossRatePoundsPerWeek: goals?.lossRatePoundsPerWeek,
                    weightPounds: latestWeightKilograms.map { $0 * 2.204_622_621_8 },
                    activeEnergyTodayKcal: currentDay?.activeEnergyKilocalories,
                    activeEnergyBaselineKcal: snapshot.baseline?.activeEnergyKilocalories
                )
            )
        }
    }

    private func latestWeight(in snapshot: HealthSyncSnapshot) -> Double? {
        if case let .available(profile) = snapshot.profileStatus,
           profile.weightKilograms.isFinite,
           profile.weightKilograms > 0 {
            return profile.weightKilograms
        }
        return snapshot.dailyAggregates
            .reversed()
            .compactMap(\.bodyMassKilograms)
            .first { $0.isFinite && $0 > 0 }
    }
}
