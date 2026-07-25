import Foundation
@preconcurrency import HealthKit

actor HealthKitClient: HealthDataClient {
    nonisolated static var isHealthDataAvailable: Bool {
        HKHealthStore.isHealthDataAvailable()
    }
    private let healthStore: HKHealthStore
    private let calendar: Calendar
    private var observerQueries: [HKObserverQuery] = []

    init(
        healthStore: HKHealthStore = HKHealthStore(),
        calendar: Calendar = .current
    ) {
        self.healthStore = healthStore
        self.calendar = calendar
    }

    func requestAuthorization() async throws {
        guard HKHealthStore.isHealthDataAvailable() else {
            throw HealthDataError.healthDataUnavailable
        }
        do {
            var readTypes = Set<HKObjectType>()
            for metric in HealthMetric.independentlySynced {
                if let type = try? Self.sampleType(for: metric) {
                    readTypes.insert(type)
                }
            }
            guard
                let dateOfBirth = HKObjectType.characteristicType(forIdentifier: .dateOfBirth),
                let biologicalSex = HKObjectType.characteristicType(forIdentifier: .biologicalSex)
            else {
                throw HealthDataError.healthDataUnavailable
            }
            readTypes.insert(dateOfBirth)
            readTypes.insert(biologicalSex)
            try await healthStore.requestAuthorization(toShare: [], read: readTypes)
        } catch {
            throw Self.normalized(error)
        }
    }

    func profile() async throws -> HealthProfile {
        do {
            let birthComponents = try healthStore.dateOfBirthComponents()
            var birthCalendar = Calendar(identifier: .gregorian)
            birthCalendar.timeZone = TimeZone(secondsFromGMT: 0)!
            guard let birthDate = birthCalendar.date(from: birthComponents) else {
                throw HealthDataError.profileUnavailable
            }
            let sex: BiologicalSex
            switch try healthStore.biologicalSex().biologicalSex {
            case .female:
                sex = .female
            case .male:
                sex = .male
            case .other, .notSet:
                sex = .notSet
            @unknown default:
                sex = .notSet
            }
            async let heightMeters = latestQuantityValue(for: .height)
            async let weightKilograms = latestQuantityValue(for: .bodyMass)
            return try await HealthProfile(
                birthDate: birthDate,
                biologicalSex: sex,
                heightMeters: heightMeters,
                weightKilograms: weightKilograms
            )
        } catch {
            throw Self.normalized(error)
        }
    }

    private func latestObservation(for metric: HealthMetric) async throws -> HealthObservation? {
        guard HKHealthStore.isHealthDataAvailable() else {
            throw HealthDataError.healthDataUnavailable
        }
        let type = try Self.sampleType(for: metric)
        let calendar = calendar
        do {
            return try await withCheckedThrowingContinuation { continuation in
                let query = HKSampleQuery(
                    sampleType: type,
                    predicate: nil,
                    limit: 1,
                    sortDescriptors: [
                        NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
                    ]
                ) { _, samples, error in
                    if let error {
                        continuation.resume(throwing: error)
                        return
                    }
                    do {
                        let observation = try samples?.first.flatMap {
                            // A workout yields its energy row too; this path wants
                            // the observation for the metric that was asked for.
                            try Self.observations(from: $0, metric: metric, calendar: calendar)
                                .first { $0.metric == metric }
                        }
                        continuation.resume(returning: observation)
                    } catch {
                        continuation.resume(throwing: error)
                    }
                }
                healthStore.execute(query)
            }
        } catch {
            throw Self.normalized(error)
        }
    }

    private func latestQuantityValue(for metric: HealthMetric) async throws -> Double {
        guard let observation = try await latestObservation(for: metric) else {
            throw HealthDataError.profileUnavailable
        }
        return observation.value
    }

    func changes(
        for metric: HealthMetric,
        anchor archive: Data?,
        since: Date?
    ) async throws -> HealthChangeBatch {
        guard HKHealthStore.isHealthDataAvailable() else {
            throw HealthDataError.healthDataUnavailable
        }
        let type = try Self.sampleType(for: metric)
        let anchor = try Self.unarchiveAnchor(archive)
        let predicate = since.map {
            HKQuery.predicateForSamples(withStart: $0, end: nil, options: .strictStartDate)
        }

        do {
            let result = try await anchoredChanges(
                type: type,
                metric: metric,
                predicate: predicate,
                anchor: anchor
            )
            let nextArchive = try NSKeyedArchiver.archivedData(
                withRootObject: result.anchor,
                requiringSecureCoding: true
            )
            return HealthChangeBatch(
                added: result.added,
                deletedIDs: result.deletedIDs,
                nextAnchor: nextArchive
            )
        } catch {
            throw Self.normalized(error)
        }
    }

    func observeChanges(
        _ handler: @escaping @Sendable (HealthMetric) -> Void
    ) async throws {
        guard HKHealthStore.isHealthDataAvailable() else {
            throw HealthDataError.healthDataUnavailable
        }
        guard observerQueries.isEmpty else { return }

        for metric in HealthMetric.independentlySynced {
            guard let type = try? Self.sampleType(for: metric) else { continue }
            let query = HKObserverQuery(sampleType: type, predicate: nil) { _, completion, error in
                defer { completion() }
                guard error == nil else { return }
                handler(metric)
            }
            observerQueries.append(query)
            healthStore.execute(query)
        }
    }

    nonisolated static func canonicalValue(
        for quantity: HKQuantity,
        metric: HealthMetric
    ) throws -> Double {
        switch metric {
        case .bodyMass, .leanBodyMass:
            quantity.doubleValue(for: .gramUnit(with: .kilo))
        case .bodyFatPercentage:
            quantity.doubleValue(for: .percent())
        case .bodyMassIndex:
            quantity.doubleValue(for: .count())
        case .height:
            quantity.doubleValue(for: .meter())
        case .basalEnergy, .activeEnergy, .workoutEnergy:
            quantity.doubleValue(for: .kilocalorie())
        case .stepCount:
            quantity.doubleValue(for: .count())
        case .workout, .sleep:
            throw HealthDataError.unsupportedSample(metric)
        }
    }

    private func anchoredChanges(
        type: HKSampleType,
        metric: HealthMetric,
        predicate: NSPredicate?,
        anchor: HKQueryAnchor?
    ) async throws -> (added: [HealthObservation], deletedIDs: [UUID], anchor: HKQueryAnchor) {
        let calendar = calendar
        return try await withCheckedThrowingContinuation { continuation in
            let query = HKAnchoredObjectQuery(
                type: type,
                predicate: predicate,
                anchor: anchor,
                limit: HKObjectQueryNoLimit
            ) { _, samples, deletedObjects, nextAnchor, error in
                if let error {
                    continuation.resume(throwing: error)
                    return
                }
                guard let nextAnchor else {
                    continuation.resume(throwing: HealthDataError.invalidAnchor)
                    return
                }
                do {
                    let added = try (samples ?? []).flatMap {
                        try Self.observations(from: $0, metric: metric, calendar: calendar)
                    }
                    continuation.resume(returning: (
                        added: added,
                        deletedIDs: (deletedObjects ?? []).map(\.uuid),
                        anchor: nextAnchor
                    ))
                } catch {
                    continuation.resume(throwing: error)
                }
            }
            healthStore.execute(query)
        }
    }

    /// Converts one HealthKit sample into the observations it carries.
    ///
    /// Most samples produce exactly one. A workout produces two — its duration
    /// and, when Health reports one, its energy burn — because an observation
    /// holds a single scalar. Both share the sample's interval, which is how the
    /// aggregator pairs them back together.
    private nonisolated static func observations(
        from sample: HKSample,
        metric: HealthMetric,
        calendar: Calendar
    ) throws -> [HealthObservation] {
        let value: Double
        var subtype: String?

        switch metric {
        case .bodyMass, .bodyFatPercentage, .bodyMassIndex, .leanBodyMass,
             .height, .basalEnergy, .activeEnergy, .workoutEnergy, .stepCount:
            guard let quantitySample = sample as? HKQuantitySample else {
                throw HealthDataError.unsupportedSample(metric)
            }
            value = try canonicalValue(for: quantitySample.quantity, metric: metric)
        case .workout:
            guard let workout = sample as? HKWorkout else {
                throw HealthDataError.unsupportedSample(metric)
            }
            value = workout.duration
            subtype = workout.workoutActivityType.fondDisplayName
        case .sleep:
            guard let category = sample as? HKCategorySample else {
                throw HealthDataError.unsupportedSample(metric)
            }
            guard [1, 3, 4, 5].contains(category.value) else {
                return []
            }
            value = category.endDate.timeIntervalSince(category.startDate)
        }

        let primary = HealthObservation(
            id: sample.uuid,
            metric: metric,
            startAt: sample.startDate,
            endAt: sample.endDate,
            value: value,
            canonicalUnit: metric.canonicalUnit,
            sourceBundle: sample.sourceRevision.source.bundleIdentifier,
            sourceDevice: sourceDeviceIdentifier(for: sample),
            localDay: localDay(for: sample.startDate, calendar: calendar),
            subtype: subtype
        )

        guard metric == .workout, let workout = sample as? HKWorkout,
              let burned = workoutEnergyKilocalories(of: workout) else {
            return [primary]
        }

        return [primary, HealthObservation(
            id: HealthObservation.derivedIdentifier(from: sample.uuid, metric: .workoutEnergy),
            metric: .workoutEnergy,
            startAt: sample.startDate,
            endAt: sample.endDate,
            value: burned,
            canonicalUnit: HealthMetric.workoutEnergy.canonicalUnit,
            sourceBundle: sample.sourceRevision.source.bundleIdentifier,
            sourceDevice: sourceDeviceIdentifier(for: sample),
            localDay: localDay(for: sample.startDate, calendar: calendar),
            subtype: subtype
        )]
    }

    /// Total active energy for a workout, or nil when Health did not record one.
    ///
    /// Returning nil rather than zero matters: the Today card distinguishes a
    /// session with no reported burn from a session that burned nothing.
    private nonisolated static func workoutEnergyKilocalories(of workout: HKWorkout) -> Double? {
        guard let type = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned),
              let statistics = workout.statistics(for: type),
              let quantity = statistics.sumQuantity() else {
            return nil
        }
        return quantity.doubleValue(for: .kilocalorie())
    }

    private nonisolated static func sourceDeviceIdentifier(for sample: HKSample) -> String {
        let device = sample.device
        let components = [
            sample.sourceRevision.productType,
            device?.localIdentifier,
            device?.udiDeviceIdentifier,
            device?.manufacturer,
            device?.model,
            device?.hardwareVersion
        ]
        .compactMap { $0 }
        .filter { !$0.isEmpty }
        if !components.isEmpty {
            return components.joined(separator: "|")
        }
        let bundle = HealthSource.normalizedBundleIdentifier(
            sample.sourceRevision.source.bundleIdentifier
        )
        return "bundle:\(bundle)"
    }

    nonisolated static func sampleType(for metric: HealthMetric) throws -> HKSampleType {
        let type: HKSampleType?
        switch metric {
        case .bodyMass:
            type = HKObjectType.quantityType(forIdentifier: .bodyMass)
        case .bodyFatPercentage:
            type = HKObjectType.quantityType(forIdentifier: .bodyFatPercentage)
        case .bodyMassIndex:
            type = HKObjectType.quantityType(forIdentifier: .bodyMassIndex)
        case .leanBodyMass:
            type = HKObjectType.quantityType(forIdentifier: .leanBodyMass)
        case .height:
            type = HKObjectType.quantityType(forIdentifier: .height)
        case .basalEnergy:
            type = HKObjectType.quantityType(forIdentifier: .basalEnergyBurned)
        case .activeEnergy:
            type = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned)
        case .workout, .workoutEnergy:
            type = HKObjectType.workoutType()
        case .sleep:
            type = HKObjectType.categoryType(forIdentifier: .sleepAnalysis)
        case .stepCount:
            type = HKObjectType.quantityType(forIdentifier: .stepCount)
        }
        guard let type else {
            throw HealthDataError.metricUnavailable(metric)
        }
        return type
    }

    private nonisolated static func unarchiveAnchor(_ archive: Data?) throws -> HKQueryAnchor? {
        guard let archive else { return nil }
        do {
            guard let anchor = try NSKeyedUnarchiver.unarchivedObject(
                ofClass: HKQueryAnchor.self,
                from: archive
            ) else {
                throw HealthDataError.invalidAnchor
            }
            return anchor
        } catch {
            throw HealthDataError.invalidAnchor
        }
    }

    private nonisolated static func localDay(for date: Date, calendar: Calendar) -> String {
        let components = calendar.dateComponents([.year, .month, .day], from: date)
        return String(
            format: "%04d-%02d-%02d",
            components.year ?? 0,
            components.month ?? 0,
            components.day ?? 0
        )
    }

    private nonisolated static func normalized(_ error: any Error) -> any Error {
        let cocoaError = error as NSError
        if
            cocoaError.domain == HKErrorDomain,
            cocoaError.code == HKError.Code.errorAuthorizationDenied.rawValue
        {
            return HealthDataError.authorizationDenied
        }
        return error
    }
}
