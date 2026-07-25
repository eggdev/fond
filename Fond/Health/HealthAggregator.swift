import Foundation

struct DailyHealthAggregate: Equatable, Sendable {
    let localDay: String
    let activeEnergyKilocalories: Double?
    let basalEnergyKilocalories: Double?
    let sleepSeconds: Double?
    let workoutSeconds: Double?
    let bodyMassKilograms: Double?
    let bodyFatRatio: Double?
    let bodyMassIndex: Double?
    let leanBodyMassKilograms: Double?
    let heightMeters: Double?
    let stepCount: Double?
    init(
        localDay: String,
        activeEnergyKilocalories: Double?,
        basalEnergyKilocalories: Double?,
        sleepSeconds: Double?,
        workoutSeconds: Double?,
        bodyMassKilograms: Double?,
        bodyFatRatio: Double?,
        heightMeters: Double?,
        bodyMassIndex: Double? = nil,
        leanBodyMassKilograms: Double? = nil,
        stepCount: Double? = nil
    ) {
        self.localDay = localDay
        self.activeEnergyKilocalories = activeEnergyKilocalories
        self.basalEnergyKilocalories = basalEnergyKilocalories
        self.sleepSeconds = sleepSeconds
        self.workoutSeconds = workoutSeconds
        self.bodyMassKilograms = bodyMassKilograms
        self.bodyFatRatio = bodyFatRatio
        self.heightMeters = heightMeters
        self.bodyMassIndex = bodyMassIndex
        self.leanBodyMassKilograms = leanBodyMassKilograms
        self.stepCount = stepCount
    }
}

/// One session read back from Apple Health, with its energy paired in.
///
/// Duration and energy arrive as two observations because `HealthObservation`
/// carries a single scalar. `energyKilocalories` stays optional so the card can
/// tell "Health did not report a burn" from "burned nothing" — showing zero for
/// a missing figure would be a quiet lie about the session.
struct RecordedWorkout: Identifiable, Equatable, Sendable {
    let id: UUID
    let activityName: String?
    let startAt: Date
    let endAt: Date
    let durationSeconds: Double
    let energyKilocalories: Double?

    var localDay: String
}

struct HealthBaseline: Equatable, Sendable {
    let validDayCount: Int
    let activeEnergyKilocalories: Double
    let basalEnergyKilocalories: Double
    let maintenanceEnergyKilocalories: Double
}

struct HealthAggregator: Sendable {
    let calendar: Calendar
    let preferredSourceBundles: [HealthMetric: String]

    init(
        calendar: Calendar = .current,
        preferredSourceBundles: [HealthMetric: String] = [:]
    ) {
        self.calendar = calendar
        self.preferredSourceBundles = preferredSourceBundles
    }

    func dailyAggregates(from observations: [HealthObservation]) -> [DailyHealthAggregate] {
        Dictionary(grouping: observations, by: \.localDay)
            .map { localDay, dayObservations in
                DailyHealthAggregate(
                    localDay: localDay,
                    activeEnergyKilocalories: reconciledSum(
                        metric: .activeEnergy,
                        observations: dayObservations
                    ),
                    basalEnergyKilocalories: reconciledSum(
                        metric: .basalEnergy,
                        observations: dayObservations
                    ),
                    sleepSeconds: reconciledSleepDuration(observations: dayObservations),
                    workoutSeconds: reconciledSum(metric: .workout, observations: dayObservations),
                    bodyMassKilograms: latestValue(metric: .bodyMass, observations: dayObservations),
                    bodyFatRatio: latestValue(metric: .bodyFatPercentage, observations: dayObservations),
                    heightMeters: latestValue(metric: .height, observations: dayObservations),
                    bodyMassIndex: latestValue(metric: .bodyMassIndex, observations: dayObservations),
                    leanBodyMassKilograms: latestValue(
                        metric: .leanBodyMass,
                        observations: dayObservations
                    ),
                    stepCount: reconciledSum(metric: .stepCount, observations: dayObservations)
                )
            }
            .sorted { $0.localDay < $1.localDay }
    }

    /// Pairs each recorded workout's duration with the energy observation that
    /// shares its interval.
    ///
    /// Matching on the interval rather than on an identifier is what the data
    /// supports: the two observations are written from one `HKWorkout` and carry
    /// its exact start and end. A duration with no matching energy still yields a
    /// workout, with `energyKilocalories` left nil.
    func recordedWorkouts(from observations: [HealthObservation]) -> [RecordedWorkout] {
        let energyByInterval = Dictionary(
            observations
                .filter { $0.metric == .workoutEnergy }
                .map { (Interval(startAt: $0.startAt, endAt: $0.endAt), $0.value) },
            uniquingKeysWith: (+)
        )

        return observations
            .filter { $0.metric == .workout }
            .sorted { $0.startAt < $1.startAt }
            .map { workout in
                RecordedWorkout(
                    id: workout.id,
                    activityName: workout.subtype,
                    startAt: workout.startAt,
                    endAt: workout.endAt,
                    durationSeconds: workout.value,
                    energyKilocalories: energyByInterval[
                        Interval(startAt: workout.startAt, endAt: workout.endAt)
                    ],
                    localDay: workout.localDay
                )
            }
    }

    private struct Interval: Hashable {
        let startAt: Date
        let endAt: Date
    }

    func baseline(
        from aggregates: [DailyHealthAggregate],
        currentLocalDay: String
    ) -> HealthBaseline? {
        let validDays = aggregates
            .filter {
                $0.localDay < currentLocalDay
                    && $0.activeEnergyKilocalories != nil
                    && $0.basalEnergyKilocalories != nil
            }
            .sorted { $0.localDay < $1.localDay }
            .suffix(28)

        guard !validDays.isEmpty else { return nil }
        let active = Self.median(validDays.map { $0.activeEnergyKilocalories! })
        let basal = Self.median(validDays.map { $0.basalEnergyKilocalories! })
        return HealthBaseline(
            validDayCount: validDays.count,
            activeEnergyKilocalories: active,
            basalEnergyKilocalories: basal,
            maintenanceEnergyKilocalories: active + basal
        )
    }

    private static func median(_ values: [Double]) -> Double {
        precondition(!values.isEmpty)
        let sorted = values.sorted()
        let middle = sorted.count / 2
        return sorted.count.isMultiple(of: 2)
            ? (sorted[middle - 1] + sorted[middle]) / 2
            : sorted[middle]
    }

    private func reconciledSum(
        metric: HealthMetric,
        observations: [HealthObservation]
    ) -> Double? {
        let matching = observations.filter { $0.metric == metric }
        guard !matching.isEmpty else { return nil }
        let selected = selectedSourceObservations(metric: metric, observations: matching) { sourceSamples in
            sourceSamples.reduce(0) { $0 + $1.value }
        }
        return selected.reduce(0) { $0 + $1.value }
    }

    private func reconciledSleepDuration(observations: [HealthObservation]) -> Double? {
        let sleep = observations.filter { $0.metric == .sleep }
        guard !sleep.isEmpty else { return nil }
        let selected = selectedSourceObservations(metric: .sleep, observations: sleep) { samples in
            mergedDuration(samples)
        }
        return mergedDuration(selected)
    }

    private func latestValue(
        metric: HealthMetric,
        observations: [HealthObservation]
    ) -> Double? {
        let matching = observations.filter { $0.metric == metric }
        guard !matching.isEmpty else { return nil }
        return selectedSourceObservations(metric: metric, observations: matching) { samples in
            samples.map(\.endAt).max()?.timeIntervalSince1970 ?? 0
        }
        .max { lhs, rhs in
            if lhs.endAt == rhs.endAt { return lhs.id.uuidString < rhs.id.uuidString }
            return lhs.endAt < rhs.endAt
        }?
        .value
    }

    private struct SourceStream: Hashable {
        let bundleIdentifier: String
        let deviceIdentifier: String

        var sortKey: String {
            "\(bundleIdentifier)|\(deviceIdentifier)"
        }
    }

    private func selectedSourceObservations(
        metric: HealthMetric,
        observations: [HealthObservation],
        score: ([HealthObservation]) -> Double
    ) -> [HealthObservation] {
        let preferredBundle = preferredSourceBundles[metric].map(
            HealthSource.normalizedBundleIdentifier
        )
        let preferred = observations.filter {
            HealthSource.normalizedBundleIdentifier($0.sourceBundle) == preferredBundle
        }
        let candidates = preferred.isEmpty ? observations : preferred
        let byStream = Dictionary(grouping: candidates) {
            SourceStream(
                bundleIdentifier: HealthSource.normalizedBundleIdentifier($0.sourceBundle),
                deviceIdentifier: $0.sourceDevice
            )
        }

        return byStream
            .max { lhs, rhs in
                let lhsScore = score(lhs.value)
                let rhsScore = score(rhs.value)
                if lhsScore == rhsScore { return lhs.key.sortKey > rhs.key.sortKey }
                return lhsScore < rhsScore
            }?
            .value ?? []
    }

    private func mergedDuration(_ observations: [HealthObservation]) -> Double {
        let sorted = observations
            .filter { $0.endAt > $0.startAt }
            .sorted {
                if $0.startAt == $1.startAt { return $0.endAt < $1.endAt }
                return $0.startAt < $1.startAt
            }
        guard let first = sorted.first else { return 0 }
        var intervalStart = first.startAt
        var intervalEnd = first.endAt
        var total: TimeInterval = 0
        for observation in sorted.dropFirst() {
            if observation.startAt <= intervalEnd {
                intervalEnd = max(intervalEnd, observation.endAt)
            } else {
                total += intervalEnd.timeIntervalSince(intervalStart)
                intervalStart = observation.startAt
                intervalEnd = observation.endAt
            }
        }
        total += intervalEnd.timeIntervalSince(intervalStart)
        return total
    }
}
