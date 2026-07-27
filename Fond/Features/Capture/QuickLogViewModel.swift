import Foundation
import Observation

enum QuickLogDraftValidationError: Equatable, Sendable {
    case empty
    case tooLong
}

enum QuickLogSendError: Equatable, Sendable {
    case durableAcceptanceFailed
}

enum QuickLogRowAction: Equatable, Sendable {
    case retry
    case cancel
}

enum QuickLogRowCommandState: Equatable, Sendable {
    case idle
    case retrying
    case cancelling
    case failed(action: QuickLogRowAction)
}

struct QuickLogCompletion: Identifiable, Equatable, Sendable {
    var id: UUID { requestID }
    var mealID: UUID { meal.id }
    var localDay: String { meal.localDay }
    var displayName: String { meal.items.map(\.name).joined(separator: ", ") }
    var confirmedCalories: Double { meal.confirmedCalories }

    let requestID: UUID
    let confirmedAt: Date
    let meal: Meal
}

@MainActor
@Observable
final class QuickLogViewModel {
    var draft = "" {
        didSet {
            guard draft != oldValue else { return }
            draftRevision &+= 1
            sendError = nil
        }
    }

    private(set) var sendError: QuickLogSendError?
    private(set) var pendingCompletions: [QuickLogCompletion] = []

    var validationError: QuickLogDraftValidationError? {
        let normalized = normalizedDraft
        if normalized.isEmpty { return .empty }
        if normalized.utf16.count > 2_000 { return .tooLong }
        return nil
    }

    var canSend: Bool { !isSending && validationError == nil }
    private(set) var isSending = false
    private let lifecycle: any QuickLogLifecycleServing
    private var commandStates: [UUID: QuickLogRowCommandState] = [:]
    @ObservationIgnored private var observationTask: Task<Void, Never>?
    @ObservationIgnored private var trackedRequestIDs: Set<UUID> = []
    @ObservationIgnored private var draftRevision = 0

    init(lifecycle: any QuickLogLifecycleServing) {
        self.lifecycle = lifecycle
        restartObservation()
    }

    deinit {
        observationTask?.cancel()
    }

    func send() async {
        guard canSend else { return }
        let submittedDraftRevision = draftRevision
        let normalized = normalizedDraft

        isSending = true
        sendError = nil
        defer { isSending = false }
        do {
            let acceptance = try await lifecycle.submitQuickLog(hints: normalized)
            trackedRequestIDs.insert(acceptance.requestID)
            if let record = try? await lifecycle.quickLogLifecycleRecord(
                requestID: acceptance.requestID
            ) {
                await receive([record])
            }
            if draftRevision == submittedDraftRevision {
                draft = ""
            }
        } catch {
            sendError = .durableAcceptanceFailed
        }
    }

    func retry(requestID: UUID, mealID: UUID) async {
        guard !isCommandRunning(requestID: requestID) else { return }
        commandStates[requestID] = .retrying
        do {
            try await lifecycle.retryQuickLog(requestID: requestID, mealID: mealID)
            commandStates[requestID] = .idle
        } catch {
            commandStates[requestID] = .failed(action: .retry)
        }
    }

    func cancel(requestID: UUID, mealID: UUID) async {
        guard !isCommandRunning(requestID: requestID) else { return }
        commandStates[requestID] = .cancelling
        do {
            _ = try await lifecycle.cancelQuickLog(requestID: requestID, mealID: mealID)
            trackedRequestIDs.remove(requestID)
            commandStates.removeValue(forKey: requestID)
        } catch {
            commandStates[requestID] = .failed(action: .cancel)
        }
    }

    func commandState(for requestID: UUID) -> QuickLogRowCommandState {
        commandStates[requestID] ?? .idle
    }

    func commandErrorMessage(for requestID: UUID) -> String? {
        switch commandStates[requestID] {
        case .failed(action: .retry)?: "This entry could not be retried."
        case .failed(action: .cancel)?: "This entry could not be removed."
        case .idle?, .retrying?, .cancelling?, nil: nil
        }
    }

    func drainCompletions() -> [QuickLogCompletion] {
        let drained = pendingCompletions
        pendingCompletions.removeAll(keepingCapacity: true)
        return drained
    }

    func restartObservation() {
        observationTask?.cancel()
        let lifecycle = lifecycle
        observationTask = Task { [weak self] in
            var retryDelay: TimeInterval = 0.25
            while !Task.isCancelled {
                do {
                    if let model = self {
                        try await model.reconcileTrackedRequests()
                    } else {
                        return
                    }
                    guard !Task.isCancelled else { return }
                    let stream = lifecycle.quickLogLifecycleRecords()
                    for try await records in stream {
                        guard !Task.isCancelled, let model = self else { return }
                        retryDelay = 0.25
                        await model.receive(records)
                        try await model.reconcileTrackedRequests()
                    }
                } catch is CancellationError {
                    return
                } catch {
                    // The durable request state is reconciled before each retry.
                }

                guard !Task.isCancelled, self != nil else { return }
                do {
                    try await Task.sleep(for: .seconds(retryDelay))
                } catch {
                    return
                }
                retryDelay = min(retryDelay * 2, 5)
            }
        }
    }

    private var normalizedDraft: String {
        draft.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func isCommandRunning(requestID: UUID) -> Bool {
        switch commandStates[requestID] {
        case .retrying?, .cancelling?: true
        case .idle?, .failed?, nil: false
        }
    }


    private func reconcileTrackedRequests() async throws {
        let requestIDs = trackedRequestIDs.sorted { $0.uuidString < $1.uuidString }
        for requestID in requestIDs {
            if let record = try await lifecycle.quickLogLifecycleRecord(
                requestID: requestID
            ) {
                await receive([record])
            } else {
                trackedRequestIDs.remove(requestID)
            }
        }
    }

    private func receive(_ records: [QuickLogLifecycleRecord]) async {

        for record in records where record.isNonterminal {
            trackedRequestIDs.insert(record.requestID)
        }

        var completions: [QuickLogCompletion] = []
        for record in records where record.status == .completed {
            guard trackedRequestIDs.contains(record.requestID) else { continue }

            let hydratedRecord: QuickLogLifecycleRecord
            if record.meal == nil {
                do {
                    guard let loaded = try await lifecycle.quickLogLifecycleRecord(
                        requestID: record.requestID
                    ) else {
                        continue
                    }
                    hydratedRecord = loaded
                } catch {
                    continue
                }
            } else {
                hydratedRecord = record
            }

            guard let meal = hydratedRecord.meal,
                  meal.state == .confirmed,
                  let confirmedAt = meal.confirmedAt else {
                continue
            }
            trackedRequestIDs.remove(record.requestID)
            completions.append(QuickLogCompletion(
                requestID: record.requestID,
                confirmedAt: confirmedAt,
                meal: meal
            ))
        }

        guard !completions.isEmpty else { return }
        completions.sort {
            if $0.confirmedAt != $1.confirmedAt {
                return $0.confirmedAt < $1.confirmedAt
            }
            return $0.mealID.uuidString < $1.mealID.uuidString
        }
        pendingCompletions.append(contentsOf: completions)
        pendingCompletions.sort {
            if $0.confirmedAt != $1.confirmedAt {
                return $0.confirmedAt < $1.confirmedAt
            }
            return $0.mealID.uuidString < $1.mealID.uuidString
        }
    }
}
