import Foundation


enum HealthDataError: Error, Equatable, Sendable {
    case healthDataUnavailable
    case authorizationDenied
    case metricUnavailable(HealthMetric)
    case profileUnavailable
    case malformedData(HealthMetric)
    case invalidAnchor
    case unsupportedSample(HealthMetric)
}

struct HealthChangeBatch: Sendable {
    let added: [HealthObservation]
    let deletedIDs: [UUID]
    let nextAnchor: Data
}

protocol HealthDataClient: Sendable {
    func requestAuthorization() async throws
    func profile() async throws -> HealthProfile
    func changes(for metric: HealthMetric, anchor: Data?, since: Date?) async throws -> HealthChangeBatch
    func observeChanges(_ handler: @escaping @Sendable (HealthMetric) -> Void) async throws
}
