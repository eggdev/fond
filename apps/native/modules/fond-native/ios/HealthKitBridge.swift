import Foundation
import HealthKit

@available(iOS 16.4, *)
enum HealthKitBridge {
  private static let store = HKHealthStore()
  private static let requestedDefaultsKey = "dev.eggdev.fond.healthkit.requested"

  private static var readTypes: Set<HKObjectType> {
    let identifiers: [HKQuantityTypeIdentifier] = [
      .bodyMass,
      .bodyFatPercentage,
      .stepCount,
      .activeEnergyBurned,
      .basalEnergyBurned,
      .heartRateVariabilitySDNN,
      .restingHeartRate,
      .heartRate,
      .vo2Max,
      .dietaryWater,
    ]
    var set = Set<HKObjectType>(identifiers.compactMap { HKObjectType.quantityType(forIdentifier: $0) })
    if let sleep = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) {
      set.insert(sleep)
    }
    return set
  }

  private static var writeTypes: Set<HKSampleType> {
    let identifiers: [HKQuantityTypeIdentifier] = [
      .dietaryEnergyConsumed,
      .dietaryProtein,
      .dietaryCarbohydrates,
      .dietaryFatTotal,
      .dietaryWater,
      .bodyMass,
    ]
    var set = Set<HKSampleType>(identifiers.compactMap { HKObjectType.quantityType(forIdentifier: $0) })
    set.insert(HKObjectType.workoutType())
    return set
  }

  static func status() -> [String: Any] {
    guard HKHealthStore.isHealthDataAvailable() else {
      return [
        "available": false,
        "status": "unavailable",
        "authorized": false,
      ]
    }
    guard let probeType = HKObjectType.quantityType(forIdentifier: .dietaryEnergyConsumed) else {
      return [
        "available": true,
        "status": "notDetermined",
        "authorized": false,
      ]
    }
    let authStatus = store.authorizationStatus(for: probeType)
    let wasRequested = UserDefaults.standard.bool(forKey: requestedDefaultsKey)
    let statusString: String
    let authorized: Bool
    switch authStatus {
    case .sharingAuthorized:
      statusString = "sharingAuthorized"
      authorized = true
    case .sharingDenied:
      statusString = wasRequested ? "sharingDenied" : "notDetermined"
      authorized = false
    case .notDetermined:
      statusString = wasRequested ? "sharingAuthorized" : "notDetermined"
      authorized = wasRequested
    @unknown default:
      statusString = "notDetermined"
      authorized = false
    }
    return [
      "available": true,
      "status": statusString,
      "authorized": authorized,
    ]
  }

  static func requestAccess() async -> [String: Any] {
    guard HKHealthStore.isHealthDataAvailable() else {
      return status()
    }
    do {
      try await store.requestAuthorization(toShare: writeTypes, read: readTypes)
      UserDefaults.standard.set(true, forKey: requestedDefaultsKey)
      return status()
    } catch {
      return [
        "available": true,
        "status": "sharingDenied",
        "authorized": false,
        "error": error.localizedDescription,
      ]
    }
  }

  static func readWindow(days: Int) async -> [[String: Any]] {
    guard HKHealthStore.isHealthDataAvailable() else {
      return []
    }
    let clampedDays = max(1, min(14, days))
    let calendar = Calendar.current
    let todayStart = calendar.startOfDay(for: Date())
    guard let windowStart = calendar.date(byAdding: .day, value: -(clampedDays - 1), to: todayStart),
          let windowEnd = calendar.date(byAdding: .day, value: 1, to: todayStart)
    else {
      return []
    }

    let formatter = DateFormatter()
    formatter.calendar = calendar
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.timeZone = calendar.timeZone
    formatter.dateFormat = "yyyy-MM-dd"

    var dates: [Date] = []
    var byDateKey: [String: [String: Any]] = [:]
    for offset in 0..<clampedDays {
      if let day = calendar.date(byAdding: .day, value: offset, to: windowStart) {
        let key = formatter.string(from: day)
        dates.append(day)
        byDateKey[key] = ["date": key]
      }
    }

    async let stepsMap = sumDaily(
      identifier: .stepCount,
      unit: HKUnit.count(),
      start: windowStart,
      end: windowEnd,
      anchor: todayStart,
      formatter: formatter
    )
    async let activeMap = sumDaily(
      identifier: .activeEnergyBurned,
      unit: HKUnit.kilocalorie(),
      start: windowStart,
      end: windowEnd,
      anchor: todayStart,
      formatter: formatter
    )
    async let restingMap = sumDaily(
      identifier: .basalEnergyBurned,
      unit: HKUnit.kilocalorie(),
      start: windowStart,
      end: windowEnd,
      anchor: todayStart,
      formatter: formatter
    )
    async let waterMap = sumDaily(
      identifier: .dietaryWater,
      unit: HKUnit.fluidOunceUS(),
      start: windowStart,
      end: windowEnd,
      anchor: todayStart,
      formatter: formatter
    )
    async let weightMap = latestDaily(
      identifier: .bodyMass,
      unit: HKUnit.pound(),
      start: windowStart,
      end: windowEnd,
      formatter: formatter
    )
    async let bodyFatMap = latestDaily(
      identifier: .bodyFatPercentage,
      unit: HKUnit.percent(),
      scale: 100.0,
      start: windowStart,
      end: windowEnd,
      formatter: formatter
    )
    async let restingHrMap = latestDaily(
      identifier: .restingHeartRate,
      unit: HKUnit.count().unitDivided(by: HKUnit.minute()),
      start: windowStart,
      end: windowEnd,
      formatter: formatter
    )
    async let hrvMap = latestDaily(
      identifier: .heartRateVariabilitySDNN,
      unit: HKUnit.secondUnit(with: .milli),
      start: windowStart,
      end: windowEnd,
      formatter: formatter
    )
    async let peakHrMap = maxDaily(
      identifier: .heartRate,
      unit: HKUnit.count().unitDivided(by: HKUnit.minute()),
      start: windowStart,
      end: windowEnd,
      formatter: formatter
    )
    async let vo2Map = latestDaily(
      identifier: .vo2Max,
      unit: HKUnit.literUnit(with: .milli).unitDivided(by: HKUnit.gramUnit(with: .kilo).unitMultiplied(by: HKUnit.minute())),
      start: windowStart,
      end: windowEnd,
      formatter: formatter
    )
    async let sleepMap = readSleepDaily(start: windowStart, end: windowEnd, formatter: formatter)

    let (steps, active, resting, water, weight, bodyFat, restingHr, hrv, peakHr, vo2, sleep) = await (
      stepsMap,
      activeMap,
      restingMap,
      waterMap,
      weightMap,
      bodyFatMap,
      restingHrMap,
      hrvMap,
      peakHrMap,
      vo2Map,
      sleepMap
    )

    for (key, value) in steps where byDateKey[key] != nil {
      byDateKey[key]?["steps"] = Int(value.rounded())
    }
    for (key, value) in active where byDateKey[key] != nil {
      byDateKey[key]?["activeKcal"] = Int(value.rounded())
    }
    for (key, value) in resting where byDateKey[key] != nil {
      byDateKey[key]?["restingKcal"] = Int(value.rounded())
    }
    for (key, value) in water where byDateKey[key] != nil {
      byDateKey[key]?["waterOz"] = (value * 10.0).rounded() / 10.0
    }
    for (key, value) in weight where byDateKey[key] != nil {
      byDateKey[key]?["weightLb"] = (value * 10.0).rounded() / 10.0
    }
    for (key, value) in bodyFat where byDateKey[key] != nil {
      byDateKey[key]?["bodyFatPct"] = (value * 10.0).rounded() / 10.0
    }
    for (key, value) in restingHr where byDateKey[key] != nil {
      byDateKey[key]?["restingHrBpm"] = Int(value.rounded())
    }
    for (key, value) in hrv where byDateKey[key] != nil {
      byDateKey[key]?["hrvMs"] = Int(value.rounded())
    }
    for (key, value) in peakHr where byDateKey[key] != nil {
      byDateKey[key]?["peakHrBpm"] = Int(value.rounded())
    }
    for (key, value) in vo2 where byDateKey[key] != nil {
      byDateKey[key]?["vo2Max"] = (value * 10.0).rounded() / 10.0
    }
    for (key, value) in sleep where byDateKey[key] != nil {
      byDateKey[key]?["sleepHours"] = (value * 10.0).rounded() / 10.0
    }

    return dates.compactMap { date in
      byDateKey[formatter.string(from: date)]
    }
  }

  static func writeNutrition(_ payload: [String: Any]) async -> Bool {
    guard HKHealthStore.isHealthDataAvailable() else {
      return false
    }
    let timestamp = parseDate(payload["dateIso"] as? String) ?? Date()
    let title = (payload["title"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
    var metadata: [String: Any] = [:]
    if let title, !title.isEmpty {
      metadata[HKMetadataKeyFoodType] = title
    }

    var samples: [HKQuantitySample] = []
    let pairs: [(HKQuantityTypeIdentifier, HKUnit, Double?)] = [
      (.dietaryEnergyConsumed, HKUnit.kilocalorie(), payload["kcal"] as? Double),
      (.dietaryProtein, HKUnit.gram(), payload["proteinG"] as? Double),
      (.dietaryCarbohydrates, HKUnit.gram(), payload["carbsG"] as? Double),
      (.dietaryFatTotal, HKUnit.gram(), payload["fatG"] as? Double),
    ]
    for (identifier, unit, value) in pairs {
      if let value, value > 0, let type = HKObjectType.quantityType(forIdentifier: identifier) {
        let quantity = HKQuantity(unit: unit, doubleValue: value)
        samples.append(
          HKQuantitySample(
            type: type,
            quantity: quantity,
            start: timestamp,
            end: timestamp,
            metadata: metadata.isEmpty ? nil : metadata
          )
        )
      }
    }
    guard !samples.isEmpty else {
      return false
    }
    return await saveSamples(samples)
  }

  static func writeWater(fluidOz: Double, dateIso: String?) async -> Bool {
    guard HKHealthStore.isHealthDataAvailable(),
          fluidOz > 0,
          let type = HKObjectType.quantityType(forIdentifier: .dietaryWater)
    else {
      return false
    }
    let timestamp = parseDate(dateIso) ?? Date()
    let sample = HKQuantitySample(
      type: type,
      quantity: HKQuantity(unit: HKUnit.fluidOunceUS(), doubleValue: fluidOz),
      start: timestamp,
      end: timestamp
    )
    return await saveSamples([sample])
  }

  static func writeWeight(weightLb: Double, dateIso: String?) async -> Bool {
    guard HKHealthStore.isHealthDataAvailable(),
          weightLb > 0,
          let type = HKObjectType.quantityType(forIdentifier: .bodyMass)
    else {
      return false
    }
    let timestamp = parseDate(dateIso) ?? Date()
    let sample = HKQuantitySample(
      type: type,
      quantity: HKQuantity(unit: HKUnit.pound(), doubleValue: weightLb),
      start: timestamp,
      end: timestamp
    )
    return await saveSamples([sample])
  }

  static func writeWorkout(_ payload: [String: Any]) async -> Bool {
    guard HKHealthStore.isHealthDataAvailable() else {
      return false
    }
    let durationMinutes = max(1.0, (payload["durationMinutes"] as? Double) ?? 30.0)
    let endDate = parseDate(payload["completedAtIso"] as? String) ?? Date()
    let startDate = endDate.addingTimeInterval(-durationMinutes * 60.0)
    let title = (payload["title"] as? String) ?? "Fond Training"
    let lowered = title.lowercased()
    let activityType: HKWorkoutActivityType =
      lowered.contains("zone") || lowered.contains("cardio")
      ? .mixedCardio
      : .traditionalStrengthTraining

    let config = HKWorkoutConfiguration()
    config.activityType = activityType
    config.locationType = .indoor

    let builder = HKWorkoutBuilder(healthStore: store, configuration: config, device: .local())
    do {
      try await builder.beginCollection(at: startDate)
      if let activeKcal = payload["activeKcal"] as? Double,
         activeKcal > 0,
         let energyType = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned)
      {
        let energySample = HKCumulativeQuantitySample(
          type: energyType,
          quantity: HKQuantity(unit: HKUnit.kilocalorie(), doubleValue: activeKcal),
          start: startDate,
          end: endDate
        )
        try await addSamples(builder: builder, samples: [energySample])
      }
      try await builder.endCollection(at: endDate)
      _ = try await builder.finishWorkout()
      return true
    } catch {
      return false
    }
  }

  private static func addSamples(builder: HKWorkoutBuilder, samples: [HKSample]) async throws {
    try await withCheckedThrowingContinuation { (cont: CheckedContinuation<Void, Error>) in
      builder.add(samples) { success, error in
        if let error {
          cont.resume(throwing: error)
        } else if !success {
          cont.resume(throwing: NSError(domain: "FondHealthKit", code: 1))
        } else {
          cont.resume()
        }
      }
    }
  }

  private static func saveSamples(_ samples: [HKSample]) async -> Bool {
    await withCheckedContinuation { cont in
      store.save(samples) { success, _ in
        cont.resume(returning: success)
      }
    }
  }

  private static func parseDate(_ iso: String?) -> Date? {
    guard let iso, !iso.isEmpty else {
      return nil
    }
    let withFrac = ISO8601DateFormatter()
    withFrac.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    if let parsed = withFrac.date(from: iso) {
      return parsed
    }
    let standard = ISO8601DateFormatter()
    standard.formatOptions = [.withInternetDateTime]
    return standard.date(from: iso)
  }

  private static func sumDaily(
    identifier: HKQuantityTypeIdentifier,
    unit: HKUnit,
    start: Date,
    end: Date,
    anchor: Date,
    formatter: DateFormatter
  ) async -> [String: Double] {
    guard let type = HKObjectType.quantityType(forIdentifier: identifier) else {
      return [:]
    }
    let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate)
    let interval = DateComponents(day: 1)
    return await withCheckedContinuation { cont in
      let query = HKStatisticsCollectionQuery(
        quantityType: type,
        quantitySamplePredicate: predicate,
        options: .cumulativeSum,
        anchorDate: anchor,
        intervalComponents: interval
      )
      query.initialResultsHandler = { _, collection, _ in
        guard let collection else {
          cont.resume(returning: [:])
          return
        }
        var results: [String: Double] = [:]
        collection.enumerateStatistics(from: start, to: end) { stats, _ in
          if let sum = stats.sumQuantity() {
            let value = sum.doubleValue(for: unit)
            if value > 0 {
              results[formatter.string(from: stats.startDate)] = value
            }
          }
        }
        cont.resume(returning: results)
      }
      store.execute(query)
    }
  }

  private static func latestDaily(
    identifier: HKQuantityTypeIdentifier,
    unit: HKUnit,
    scale: Double = 1.0,
    start: Date,
    end: Date,
    formatter: DateFormatter
  ) async -> [String: Double] {
    guard let type = HKObjectType.quantityType(forIdentifier: identifier) else {
      return [:]
    }
    let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate)
    let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
    return await withCheckedContinuation { cont in
      let query = HKSampleQuery(
        sampleType: type,
        predicate: predicate,
        limit: HKObjectQueryNoLimit,
        sortDescriptors: [sort]
      ) { _, samples, _ in
        var results: [String: Double] = [:]
        for sample in (samples as? [HKQuantitySample]) ?? [] {
          let key = formatter.string(from: sample.endDate)
          if results[key] == nil {
            results[key] = sample.quantity.doubleValue(for: unit) * scale
          }
        }
        cont.resume(returning: results)
      }
      store.execute(query)
    }
  }

  private static func maxDaily(
    identifier: HKQuantityTypeIdentifier,
    unit: HKUnit,
    start: Date,
    end: Date,
    formatter: DateFormatter
  ) async -> [String: Double] {
    guard let type = HKObjectType.quantityType(forIdentifier: identifier) else {
      return [:]
    }
    let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate)
    return await withCheckedContinuation { cont in
      let query = HKSampleQuery(
        sampleType: type,
        predicate: predicate,
        limit: HKObjectQueryNoLimit,
        sortDescriptors: nil
      ) { _, samples, _ in
        var results: [String: Double] = [:]
        for sample in (samples as? [HKQuantitySample]) ?? [] {
          let key = formatter.string(from: sample.endDate)
          let value = sample.quantity.doubleValue(for: unit)
          if let existing = results[key] {
            if value > existing {
              results[key] = value
            }
          } else if value > 0 {
            results[key] = value
          }
        }
        cont.resume(returning: results)
      }
      store.execute(query)
    }
  }

  private static func readSleepDaily(
    start: Date,
    end: Date,
    formatter: DateFormatter
  ) async -> [String: Double] {
    guard let type = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) else {
      return [:]
    }
    let lookback = Calendar.current.date(byAdding: .hour, value: -12, to: start) ?? start
    let predicate = HKQuery.predicateForSamples(withStart: lookback, end: end, options: [])
    let sort = NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)
    return await withCheckedContinuation { cont in
      let query = HKSampleQuery(
        sampleType: type,
        predicate: predicate,
        limit: HKObjectQueryNoLimit,
        sortDescriptors: [sort]
      ) { _, samples, _ in
        let asleepValues: Set<Int> = [
          HKCategoryValueSleepAnalysis.asleepUnspecified.rawValue,
          HKCategoryValueSleepAnalysis.asleepCore.rawValue,
          HKCategoryValueSleepAnalysis.asleepDeep.rawValue,
          HKCategoryValueSleepAnalysis.asleepREM.rawValue,
        ]
        var intervalsByDay: [String: [(Date, Date)]] = [:]
        for sample in (samples as? [HKCategorySample]) ?? [] {
          if asleepValues.contains(sample.value), sample.endDate > sample.startDate {
            let key = formatter.string(from: sample.endDate)
            intervalsByDay[key, default: []].append((sample.startDate, sample.endDate))
          }
        }
        var results: [String: Double] = [:]
        for (key, intervals) in intervalsByDay {
          let sorted = intervals.sorted { $0.0 < $1.0 }
          var merged: [(Date, Date)] = []
          for interval in sorted {
            if let last = merged.last, interval.0 <= last.1 {
              merged[merged.count - 1] = (last.0, max(last.1, interval.1))
            } else {
              merged.append(interval)
            }
          }
          let totalSeconds = merged.reduce(0.0) { $0 + $1.1.timeIntervalSince($1.0) }
          if totalSeconds > 0 {
            results[key] = min(24.0, totalSeconds / 3600.0)
          }
        }
        cont.resume(returning: results)
      }
      store.execute(query)
    }
  }
}
