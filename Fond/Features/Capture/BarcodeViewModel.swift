import Foundation
import Observation

enum BarcodeViewModelPhase: Equatable, Sendable {
    case entry
    case lookingUp
    case confirmation
    case saved
}

enum BarcodeViewModelError: Error, Equatable, Sendable {
    case invalidBarcode
    case notFound
    case cameraUnavailable
    case network
    case authentication
    case malformedResponse
    case serviceUnavailable
    case saveFailed
}

enum BarcodeViewModelActionError: Error, Equatable, Sendable {
    case missingCandidate
    case invalidName
    case invalidQuantity
    case saveFailed
}

@MainActor
@Observable
final class BarcodeViewModel {
    var manualBarcode = ""
    var editedName = ""
    var servingQuantity = 1.0
    private(set) var phase: BarcodeViewModelPhase = .entry
    private(set) var error: BarcodeViewModelError?
    private(set) var result: BarcodeLookupResult?
    private(set) var selectedCandidateIndex = 0

    private let lookup: any BarcodeLookingUp
    private let mealStore: MealStore
    private let now: @Sendable () -> Date
    private let localDayAtSave: @Sendable (Date) -> String
    private var lastSubmittedBarcode: String?

    init(
        lookup: any BarcodeLookingUp,
        mealStore: MealStore,
        now: @escaping @Sendable () -> Date = { .now },
        localDayAtSave: @escaping @Sendable (Date) -> String = { LocalDay.identifier(for: $0) }
    ) {
        self.lookup = lookup
        self.mealStore = mealStore
        self.now = now
        self.localDayAtSave = localDayAtSave
    }

    var barcode: GTIN? { result?.barcode }
    var candidates: [BarcodeCandidate] { result?.candidates ?? [] }

    var selectedCandidate: BarcodeCandidate? {
        guard candidates.indices.contains(selectedCandidateIndex) else { return nil }
        return candidates[selectedCandidateIndex]
    }

    var scaledNutrition: BarcodeScaledNutrition? {
        try? selectedCandidate?.scaledNutrition(quantity: servingQuantity)
    }

    var canConfirm: Bool {
        !editedName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && scaledNutrition != nil
    }

    var canRetry: Bool {
        switch error {
        case .notFound, .network, .authentication, .malformedResponse, .serviceUnavailable:
            true
        case .invalidBarcode, .cameraUnavailable, .saveFailed, nil:
            false
        }
    }

    var errorMessage: String? {
        switch error {
        case .invalidBarcode:
            "Enter a valid 8, 12, 13, or 14 digit barcode, including its check digit."
        case .notFound:
            "No catalog food matched this barcode. Check the digits or enter the meal manually."
        case .cameraUnavailable:
            "The camera scanner is unavailable. Enter the barcode digits below instead."
        case .network:
            "Fond couldn’t reach barcode lookup. Check your connection and try again."
        case .authentication:
            "Fond couldn’t verify this app for barcode lookup. Try again in a moment."
        case .malformedResponse:
            "The barcode service returned data Fond couldn’t safely use. Try again."
        case .serviceUnavailable:
            "Barcode lookup is unavailable right now. Try again or enter the meal manually."
        case .saveFailed:
            "This catalog food couldn’t be saved. Check the serving and try again."
        case nil:
            nil
        }
    }

    func lookupManualBarcode() async {
        await startLookup(rawBarcode: manualBarcode)
    }

    func lookup(scannedBarcode: String) async {
        manualBarcode = scannedBarcode
        await startLookup(rawBarcode: scannedBarcode)
    }

    func retry() async {
        guard let lastSubmittedBarcode else { return }
        await startLookup(rawBarcode: lastSubmittedBarcode)
    }

    func reportCameraUnavailable() {
        error = .cameraUnavailable
    }

    func clearError() {
        error = nil
    }

    func selectCandidate(at index: Int) {
        guard candidates.indices.contains(index) else { return }
        selectedCandidateIndex = index
        editedName = candidates[index].name
        servingQuantity = 1
        error = nil
    }

    @discardableResult
    func confirm() throws -> Meal {
        guard let candidate = selectedCandidate else {
            throw BarcodeViewModelActionError.missingCandidate
        }
        guard !editedName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            throw BarcodeViewModelActionError.invalidName
        }

        let item: MealItem
        do {
            item = try candidate.mealItem(
                name: editedName,
                quantity: servingQuantity
            )
        } catch {
            self.error = .saveFailed
            throw BarcodeViewModelActionError.invalidQuantity
        }

        let timestamp = now()
        let meal = Meal(
            id: UUID(),
            consumedAt: timestamp,
            localDay: localDayAtSave(timestamp),
            mode: .manual,
            state: .confirmed,
            items: [item],
            calorieRange: CalorieRange(lower: item.calories, upper: item.calories),
            imageRelativePath: nil,
            analysisSchemaVersion: nil,
            confirmedAt: timestamp
        )
        do {
            try mealStore.saveConfirmed(meal)
        } catch {
            self.error = .saveFailed
            throw BarcodeViewModelActionError.saveFailed
        }
        error = nil
        phase = .saved
        return meal
    }

    private func startLookup(rawBarcode: String) async {
        guard phase != .lookingUp else { return }
        guard let normalized = GTIN(rawBarcode) else {
            error = .invalidBarcode
            phase = .entry
            return
        }

        manualBarcode = normalized.rawValue
        lastSubmittedBarcode = normalized.rawValue
        error = nil
        phase = .lookingUp
        do {
            let result = try await lookup.lookup(
                barcode: normalized.rawValue,
                requestID: UUID()
            )
            guard !result.candidates.isEmpty else {
                throw BarcodeClientError.invalidResponse
            }
            self.result = result
            selectedCandidateIndex = 0
            editedName = result.candidates[0].name
            servingQuantity = 1
            phase = .confirmation
        } catch let clientError as BarcodeClientError {
            error = Self.viewError(for: clientError)
            phase = .entry
        } catch {
            self.error = .network
            phase = .entry
        }
    }

    private static func viewError(for error: BarcodeClientError) -> BarcodeViewModelError {
        switch error {
        case .invalidBarcode:
            .invalidBarcode
        case .notFound:
            .notFound
        case .network:
            .network
        case .authentication:
            .authentication
        case .invalidResponse:
            .malformedResponse
        case .configurationUnavailable, .serviceUnavailable, .server:
            .serviceUnavailable
        }
    }
}
