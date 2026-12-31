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
    ]
    var set = Set<HKObjectType>(identifiers.compactMap { HKObjectType.quantityType(forIdentifier: $0) })
    if let sleep = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) {
      set.insert(sleep)
    }
    set.insert(HKObjectType.workoutType())
    return set
  }

  private static var writeTypes: Set<HKSampleType> {
    let identifiers: [HKQuantityTypeIdentifier] = [
      .bodyMass,
      .activeEnergyBurned,
    ]
    var set = Set<HKSampleType>(identifiers.compactMap { HKObjectType.quantityType(forIdentifier: $0) })
    set.insert(HKObjectType.workoutType())
    return set
  }

  private static func writePermissions() -> (workouts: Bool, weight: Bool, activeEnergy: Bool) {
    let workouts = store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized
    let weight =
      HKObjectType.quantityType(forIdentifier: .bodyMass).map {
        store.authorizationStatus(for: $0) == .sharingAuthorized
      } ?? false
    let activeEnergy =
      HKObjectType.quantityType(forIdentifier: .activeEnergyBurned).map {
        store.authorizationStatus(for: $0) == .sharingAuthorized
      } ?? false
    return (workouts, weight, activeEnergy)
  }

  private static func anyWriteExplicitlyDenied() -> Bool {
    writeTypes.contains { store.authorizationStatus(for: $0) == .sharingDenied }
  }

  static func status() -> [String: Any] {
    guard HKHealthStore.isHealthDataAvailable() else {
      return [
        "available": false,
        "status": "unavailable",
        "authorized": false,
        "requested": false,
        "canWriteWorkouts": false,
        "canWriteWeight": false,
      ]
    }
    let perms = writePermissions()
    let anyWriteAuthorized = perms.workouts || perms.weight || perms.activeEnergy
    if anyWriteAuthorized {
      UserDefaults.standard.set(true, forKey: requestedDefaultsKey)
      return [
        "available": true,
        "status": "sharingAuthorized",
        "authorized": true,
        "requested": true,
        "canWriteWorkouts": perms.workouts,
        "canWriteWeight": perms.weight,
      ]
    }

    let wasRequested =
      UserDefaults.standard.bool(forKey: requestedDefaultsKey) || anyWriteExplicitlyDenied()
    return [
      "available": true,
      "status": wasRequested ? "sharingDenied" : "notDetermined",
      "authorized": false,
      "requested": wasRequested,
      "canWriteWorkouts": false,
      "canWriteWeight": false,
    ]
  }

  static func statusAsync() async -> [String: Any] {
    guard HKHealthStore.isHealthDataAvailable() else {
      return status()
    }
    let perms = writePermissions()
    let anyWriteAuthorized = perms.workouts || perms.weight || perms.activeEnergy
    if anyWriteAuthorized {
      UserDefaults.standard.set(true, forKey: requestedDefaultsKey)
      return [
        "available": true,
        "status": "sharingAuthorized",
        "authorized": true,
        "requested": true,
        "canWriteWorkouts": perms.workouts,
        "canWriteWeight": perms.weight,
      ]
    }

    let requestStatus = await authorizationRequestStatus()
    let requested: Bool
    switch requestStatus {
    case .unnecessary:
      UserDefaults.standard.set(true, forKey: requestedDefaultsKey)
      requested = true
    case .shouldRequest:
      requested = anyWriteExplicitlyDenied()
    case .unknown:
      requested =
        UserDefaults.standard.bool(forKey: requestedDefaultsKey) || anyWriteExplicitlyDenied()
    @unknown default:
      requested =
        UserDefaults.standard.bool(forKey: requestedDefaultsKey) || anyWriteExplicitlyDenied()
    }

    return [
      "available": true,
      "status": requested ? "sharingDenied" : "notDetermined",
      "authorized": false,
      "requested": requested,
      "canWriteWorkouts": false,
      "canWriteWeight": false,
    ]
  }

  private static func authorizationRequestStatus() async -> HKAuthorizationRequestStatus {
    await withCheckedContinuation { cont in
      store.getRequestStatusForAuthorization(toShare: writeTypes, read: readTypes) {
        requestStatus,
        error in
        if error != nil {
          cont.resume(returning: .unknown)
        } else {
          cont.resume(returning: requestStatus)
        }
      }
    }
  }

  @MainActor
  private static func promptAuthorization() async throws {
    try await store.requestAuthorization(toShare: writeTypes, read: readTypes)
  }

  static func requestAccess() async -> [String: Any] {
    guard HKHealthStore.isHealthDataAvailable() else {
      return status()
    }
    do {
      try await promptAuthorization()
      UserDefaults.standard.set(true, forKey: requestedDefaultsKey)
      return await statusAsync()
    } catch {
      return [
        "available": true,
        "status": "sharingDenied",
        "authorized": false,
        "requested": true,
        "canWriteWorkouts": false,
        "canWriteWeight": false,
        "error": error.localizedDescription,
      ]
    }
  }

  private static func dateKey(for date: Date, calendar: Calendar) -> String {
    let comps = calendar.dateComponents([.year, .month, .day], from: date)
    let y = comps.year ?? 1970
    let m = comps.month ?? 1
    let d = comps.day ?? 1
    return String(format: "%04d-%02d-%02d", y, m, d)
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

    var dateKeys: [String] = []
    var byDateKey: [String: [String: Any]] = [:]
    for offset in 0..<clampedDays {
      if let day = calendar.date(byAdding: .day, value: offset, to: windowStart) {
        let key = dateKey(for: day, calendar: calendar)
        dateKeys.append(key)
        byDateKey[key] = ["date": key]
      }
    }

    async let stepsMap = sumDaily(
      identifier: .stepCount,
      unit: HKUnit.count(),
      start: windowStart,
      end: windowEnd,
      anchor: todayStart,
      calendar: calendar
    )
    async let activeMap = sumDaily(
      identifier: .activeEnergyBurned,
      unit: HKUnit.kilocalorie(),
      start: windowStart,
      end: windowEnd,
      anchor: todayStart,
      calendar: calendar
    )
    async let restingMap = sumDaily(
      identifier: .basalEnergyBurned,
      unit: HKUnit.kilocalorie(),
      start: windowStart,
      end: windowEnd,
      anchor: todayStart,
      calendar: calendar
    )
    async let weightMap = latestDaily(
      identifier: .bodyMass,
      unit: HKUnit.pound(),
      start: windowStart,
      end: windowEnd,
      calendar: calendar
    )
    async let bodyFatMap = latestDaily(
      identifier: .bodyFatPercentage,
      unit: HKUnit.percent(),
      scale: 100.0,
      start: windowStart,
      end: windowEnd,
      calendar: calendar
    )
    async let restingHrMap = latestDaily(
      identifier: .restingHeartRate,
      unit: HKUnit.count().unitDivided(by: HKUnit.minute()),
      start: windowStart,
      end: windowEnd,
      calendar: calendar
    )
    async let hrvMap = latestDaily(
      identifier: .heartRateVariabilitySDNN,
      unit: HKUnit.secondUnit(with: .milli),
      start: windowStart,
      end: windowEnd,
      calendar: calendar
    )
    async let peakHrMap = maxDaily(
      identifier: .heartRate,
      unit: HKUnit.count().unitDivided(by: HKUnit.minute()),
      start: windowStart,
      end: windowEnd,
      anchor: todayStart,
      calendar: calendar
    )
    async let vo2Map = latestDaily(
      identifier: .vo2Max,
      unit: HKUnit.literUnit(with: .milli).unitDivided(
        by: HKUnit.gramUnit(with: .kilo).unitMultiplied(by: HKUnit.minute())
      ),
      start: windowStart,
      end: windowEnd,
      calendar: calendar
    )
    async let sleepMap = readSleepDaily(start: windowStart, end: windowEnd, calendar: calendar)
    async let workoutsMap = readWorkoutsDaily(
      start: windowStart,
      end: windowEnd,
      calendar: calendar
    )

    let (steps, active, resting, weight, bodyFat, restingHr, hrv, peakHr, vo2, sleep, workouts) =
      await (
        stepsMap,
        activeMap,
        restingMap,
        weightMap,
        bodyFatMap,
        restingHrMap,
        hrvMap,
        peakHrMap,
        vo2Map,
        sleepMap,
        workoutsMap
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
    for (key, entry) in workouts where byDateKey[key] != nil {
      if entry.minutes > 0 {
        byDateKey[key]?["workoutMinutes"] = Int(entry.minutes.rounded())
      }
      if !entry.items.isEmpty {
        byDateKey[key]?["workouts"] = entry.items
      }
    }

    var ordered = dateKeys.compactMap { byDateKey[$0] }

    // If no body weight was recorded within the trailing window, include the latest
    // reading from the past 90 days on its own date entry so Weight doesn't go blank.
    if weight.isEmpty,
       let fallback = await latestSampleWithinDays(
         identifier: .bodyMass,
         unit: HKUnit.pound(),
         lookbackDays: 90,
         before: windowStart,
         calendar: calendar
       )
    {
      ordered.insert(
        [
          "date": fallback.dateKey,
          "weightLb": (fallback.value * 10.0).rounded() / 10.0,
        ],
        at: 0
      )
    }

    return ordered
  }

  static func writeWeight(weightLb: Double, dateIso: String?) async -> Bool {
    guard HKHealthStore.isHealthDataAvailable(),
          weightLb > 0,
          let type = HKObjectType.quantityType(forIdentifier: .bodyMass),
          store.authorizationStatus(for: type) == .sharingAuthorized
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

  private static func resolveActivityType(
    archetype: String?,
    title: String
  ) -> HKWorkoutActivityType {
    if let archetype = archetype?.lowercased() {
      switch archetype {
      case "peloton_ride":
        return .cycling
      case "pilates_core":
        return .pilates
      case "flow_mobility":
        return .flexibility
      case "hiit_conditioning", "metcon", "conditioning", "posterior_conditioning":
        return .highIntensityIntervalTraining
      case "upper_strength", "upper_push_pull", "lower_strength", "full_body", "core_strength":
        return .traditionalStrengthTraining
      default:
        break
      }
    }
    let lowered = title.lowercased()
    if lowered.contains("pilates") || lowered.contains("reformer") {
      return .pilates
    }
    if lowered.contains("ride") || lowered.contains("cycl") || lowered.contains("peloton")
      || lowered.contains("spin")
    {
      return .cycling
    }
    if lowered.contains("mobility") || lowered.contains("stretch") || lowered.contains("yoga")
      || lowered.contains("recovery")
    {
      return .flexibility
    }
    if lowered.contains("zone") || lowered.contains("cardio") || lowered.contains("vo2")
      || lowered.contains("interval") || lowered.contains("hiit")
    {
      return .mixedCardio
    }
    return .traditionalStrengthTraining
  }

  static func writeWorkout(_ payload: [String: Any]) async -> Bool {
    guard HKHealthStore.isHealthDataAvailable(),
          store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized
    else {
      return false
    }
    let durationMinutes = max(1.0, (payload["durationMinutes"] as? Double) ?? 30.0)
    let endDate = parseDate(payload["completedAtIso"] as? String) ?? Date()
    let startDate = endDate.addingTimeInterval(-durationMinutes * 60.0)
    let title = (payload["title"] as? String) ?? "Fond Training"
    let archetype = payload["archetype"] as? String

    let config = HKWorkoutConfiguration()
    config.activityType = resolveActivityType(archetype: archetype, title: title)
    config.locationType = .indoor

    let builder = HKWorkoutBuilder(healthStore: store, configuration: config, device: .local())
    do {
      try await builder.beginCollection(at: startDate)
      try await addMetadata(
        builder: builder,
        metadata: [
          HKMetadataKeyWorkoutBrandName: "Fond",
          "FondWorkoutTitle": title,
        ]
      )
      if let activeKcal = payload["activeKcal"] as? Double,
         activeKcal > 0,
         let energyType = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned),
         store.authorizationStatus(for: energyType) == .sharingAuthorized
      {
        let energySample = HKQuantitySample(
          type: energyType,
          quantity: HKQuantity(unit: HKUnit.kilocalorie(), doubleValue: activeKcal),
          start: startDate,
          end: endDate
        )
        // Energy sample is best-effort; do not abort saving the workout itself if it fails.
        try? await addSamples(builder: builder, samples: [energySample])
      }
      try await builder.endCollection(at: endDate)
      _ = try await builder.finishWorkout()
      return true
    } catch {
      return false
    }
  }

  private static func addMetadata(
    builder: HKWorkoutBuilder,
    metadata: [String: Any]
  ) async throws {
    try await withCheckedThrowingContinuation { (cont: CheckedContinuation<Void, Error>) in
      builder.addMetadata(metadata) { success, error in
        if let error {
          cont.resume(throwing: error)
        } else if !success {
          cont.resume(throwing: NSError(domain: "FondHealthKit", code: 2))
        } else {
          cont.resume()
        }
      }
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

  private static func parseDate(_ raw: String?) -> Date? {
    guard let raw else {
      return nil
    }
    let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else {
      return nil
    }
    let withFrac = ISO8601DateFormatter()
    withFrac.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    if let parsed = withFrac.date(from: trimmed) {
      return parsed
    }
    let standard = ISO8601DateFormatter()
    standard.formatOptions = [.withInternetDateTime]
    if let parsed = standard.date(from: trimmed) {
      return parsed
    }
    // Accept YYYY-MM-DD local date strings (stamp at local noon to stay on that date).
    let parts = trimmed.split(separator: "-")
    if parts.count == 3,
       let year = Int(parts[0]),
       let month = Int(parts[1]),
       let day = Int(parts[2])
    {
      let calendar = Calendar.current
      let todayKey = dateKey(for: Date(), calendar: calendar)
      if trimmed == todayKey {
        return Date()
      }
      var comps = DateComponents()
      comps.year = year
      comps.month = month
      comps.day = day
      comps.hour = 12
      comps.minute = 0
      return calendar.date(from: comps)
    }
    return nil
  }

  private static func sumDaily(
    identifier: HKQuantityTypeIdentifier,
    unit: HKUnit,
    start: Date,
    end: Date,
    anchor: Date,
    calendar: Calendar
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
              results[dateKey(for: stats.startDate, calendar: calendar)] = value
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
    calendar: Calendar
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
          let key = dateKey(for: sample.endDate, calendar: calendar)
          if results[key] == nil {
            results[key] = sample.quantity.doubleValue(for: unit) * scale
          }
        }
        cont.resume(returning: results)
      }
      store.execute(query)
    }
  }

  private static func latestSampleWithinDays(
    identifier: HKQuantityTypeIdentifier,
    unit: HKUnit,
    lookbackDays: Int,
    before endDate: Date,
    calendar: Calendar
  ) async -> (dateKey: String, value: Double)? {
    guard let type = HKObjectType.quantityType(forIdentifier: identifier),
          let lookbackStart = calendar.date(byAdding: .day, value: -lookbackDays, to: endDate)
    else {
      return nil
    }
    let predicate = HKQuery.predicateForSamples(withStart: lookbackStart, end: endDate, options: [])
    let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
    return await withCheckedContinuation { cont in
      let query = HKSampleQuery(
        sampleType: type,
        predicate: predicate,
        limit: 1,
        sortDescriptors: [sort]
      ) { _, samples, _ in
        guard let sample = (samples as? [HKQuantitySample])?.first else {
          cont.resume(returning: nil)
          return
        }
        let value = sample.quantity.doubleValue(for: unit)
        guard value > 0 else {
          cont.resume(returning: nil)
          return
        }
        cont.resume(returning: (dateKey(for: sample.endDate, calendar: calendar), value))
      }
      store.execute(query)
    }
  }

  private static func maxDaily(
    identifier: HKQuantityTypeIdentifier,
    unit: HKUnit,
    start: Date,
    end: Date,
    anchor: Date,
    calendar: Calendar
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
        options: .discreteMax,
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
          if let peak = stats.maximumQuantity() {
            let value = peak.doubleValue(for: unit)
            if value > 0 {
              results[dateKey(for: stats.startDate, calendar: calendar)] = value
            }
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
    calendar: Calendar
  ) async -> [String: Double] {
    guard let type = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) else {
      return [:]
    }
    // Look back 18h before windowStart so overnight sleep starting the prior evening
    // is attributed to the wake-up calendar day.
    let lookback = calendar.date(byAdding: .hour, value: -18, to: start) ?? start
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
            // Shift sleep endDate forward by 6h so pre-midnight sleep (18:00–23:59)
            // groups onto the morning wake-up date.
            let attributedDate =
              calendar.date(byAdding: .hour, value: 6, to: sample.endDate) ?? sample.endDate
            let key = dateKey(for: attributedDate, calendar: calendar)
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

  private static func mapActivityCategory(_ type: HKWorkoutActivityType) -> String {
    switch type {
    case .cycling, .handCycling:
      return "cycling"
    case .running, .hiking, .stairClimbing, .elliptical:
      return "running"
    case .highIntensityIntervalTraining, .crossTraining, .mixedCardio:
      return "hiit"
    case .traditionalStrengthTraining, .functionalStrengthTraining:
      return "strength"
    case .pilates, .coreTraining:
      return "pilates"
    case .yoga, .flexibility, .mindAndBody, .cooldown, .walking:
      return "mobility"
    default:
      return "other"
    }
  }

  private static func readWorkoutsDaily(
    start: Date,
    end: Date,
    calendar: Calendar
  ) async -> [String: (minutes: Double, items: [[String: Any]])] {
    let type = HKObjectType.workoutType()
    let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate)
    let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: true)
    let iso = ISO8601DateFormatter()
    iso.formatOptions = [.withInternetDateTime]
    return await withCheckedContinuation { cont in
      let query = HKSampleQuery(
        sampleType: type,
        predicate: predicate,
        limit: HKObjectQueryNoLimit,
        sortDescriptors: [sort]
      ) { _, samples, _ in
        var results: [String: (minutes: Double, items: [[String: Any]])] = [:]
        for workout in (samples as? [HKWorkout]) ?? [] {
          let minutes = workout.duration / 60.0
          if minutes >= 5.0 {
            let key = dateKey(for: workout.endDate, calendar: calendar)
            var current = results[key] ?? (minutes: 0.0, items: [])
            current.minutes += minutes
            let brand = (workout.metadata?[HKMetadataKeyWorkoutBrandName] as? String) ?? ""
            var item: [String: Any] = [
              "activityType": mapActivityCategory(workout.workoutActivityType),
              "durationMinutes": Int(minutes.rounded()),
              "completedAt": iso.string(from: workout.endDate),
              "isFondExport": brand == "Fond",
            ]
            if let energyType = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned),
               let kcal = workout.statistics(for: energyType)?.sumQuantity()?.doubleValue(for: .kilocalorie()),
               kcal > 0
            {
              item["activeKcal"] = Int(kcal.rounded())
            }
            current.items.append(item)
            results[key] = current
          }
        }
        cont.resume(returning: results)
      }
      store.execute(query)
    }
  }
}
