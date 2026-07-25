import Foundation
import Observation
import UIKit

enum AnalysisPhase: Equatable, Sendable {
    case idle
    case processing
    case waitingForRetry
    case manualRetryRequired
    case awaitingConfirmation
    case confirmed
}

enum AnalysisViewModelError: Error, Equatable, Sendable {
    case missingAnalysis
    case missingMeal
    case itemNotFound
    case cannotEditConfirmedMeal
    case notConfirmed
    case emptyRecipeName
}

@MainActor
@Observable
final class AnalysisViewModel {
    private(set) var phase: AnalysisPhase = .idle
    private(set) var requestID: UUID?
    private(set) var meal: Meal?
    private(set) var nutritionLabel: NutritionLabelAnalysis?
    private(set) var clarificationPrompts: [AnalyzerClarificationPrompt] = []
    private(set) var isOffline = false
    private(set) var isConfigurationUnavailable = false
    private(set) var isTextOnly = false
    /// True while catalogue lookups are in flight. Confirmation stays
    /// available throughout — resolution enriches, it never gates.
    private(set) var isResolvingNutrition = false
    private(set) var errorMessage: String?
    var consumedServings = 1.0

    private let lifecycle: MealCaptureLifecycle
    private let fixedNow: Date?
    private var resolutionTask: Task<Void, Never>?

    init(lifecycle: MealCaptureLifecycle, fixedNow: Date? = nil) {
        self.lifecycle = lifecycle
        self.fixedNow = fixedNow
    }

    var lowConfidenceItemIDs: Set<UUID> {
        Set(meal?.items.filter { $0.confidence == .low }.map(\.id) ?? [])
    }

    var totalRange: CalorieRange? {
        meal?.calorieRange
    }

    var labelTotals: NutritionLabelTotals? {
        try? nutritionLabel?.totals(consumedServings: consumedServings)
    }

    func submit(
        imageData: Data,
        mode: MealCaptureMode,
        hints: String?
    ) async {
        guard phase == .idle else { return }
        isTextOnly = false
        phase = .processing
        errorMessage = nil
        do {
            let requestID = try await lifecycle.submit(
                imageData: imageData,
                mode: mode,
                hints: hints
            )
            await load(requestID: requestID)
        } catch {
            phase = .idle
            errorMessage = Self.message(for: error)
        }
    }

    func submit(
        image: UIImage,
        mode: MealCaptureMode,
        hints: String?
    ) async {
        guard phase == .idle else { return }
        isTextOnly = false
        phase = .processing
        errorMessage = nil
        do {
            let requestID = try await lifecycle.submit(
                image: image,
                mode: mode,
                hints: hints
            )
            await load(requestID: requestID)
        } catch {
            phase = .idle
            errorMessage = Self.message(for: error)
        }
    }

    func submitText(hints: String) async {
        guard phase == .idle else { return }
        phase = .processing
        isTextOnly = true
        errorMessage = nil
        do {
            let requestID = try await lifecycle.submitText(hints: hints)
            await load(requestID: requestID)
        } catch {
            phase = .idle
            errorMessage = Self.textMessage(for: error)
        }
    }

    func load(requestID: UUID) async {
        self.requestID = requestID
        let record: MealCaptureRecord
        do {
            guard let loaded = try await lifecycle.load(requestID: requestID) else {
                resetMissingAnalysis()
                return
            }
            record = loaded
        } catch {
            phase = .idle
            errorMessage = "The saved meal could not be opened."
            return
        }

        let snapshot = record.pendingAnalysis
        meal = record.meal
        nutritionLabel = snapshot.result?.nutritionLabel
        clarificationPrompts = snapshot.result?.clarificationPrompts ?? []
        isOffline = snapshot.lastErrorCode?.hasPrefix("network_") == true
        isConfigurationUnavailable = snapshot.lastErrorCode == "configuration_unavailable"
        isTextOnly = snapshot.imageRelativePath == nil
        switch snapshot.status {
        case .pending, .processing:
            phase = .waitingForRetry
            if isConfigurationUnavailable {
                errorMessage = "Private analysis isn’t configured in this build. Your saved entry stays put; you can search for the food by name instead."
            } else if isOffline {
                errorMessage = "Saved offline. Fond will retry when a connection is available while Fond is open."
            } else {
                errorMessage = isTextOnly
                    ? "Your meal description is saved. Analysis will retry automatically while Fond is open."
                    : "The photo is saved. Analysis will retry automatically while Fond is open."
            }
        case .manualRetry:
            phase = .manualRetryRequired
            if isConfigurationUnavailable {
                errorMessage = "Private analysis isn’t configured in this build. Your saved entry stays put; you can search for the food by name instead."
            } else {
                errorMessage = isTextOnly
                    ? "Your meal description is still saved. Retry when you are ready."
                    : "The photo is still saved. Retry when you are ready."
            }
        case .completed:
            phase = meal?.state == .confirmed ? .confirmed : .awaitingConfirmation
            errorMessage = nil
            if phase == .awaitingConfirmation {
                resolveCatalogueNutrition()
            }
        }
    }

    /// Resolves the candidate's items against the food catalogue in the
    /// background so the confirmation screen paints immediately and fills in
    /// its sources as they arrive.
    private func resolveCatalogueNutrition() {
        guard let candidate = meal else { return }
        resolutionTask?.cancel()
        isResolvingNutrition = true
        resolutionTask = Task { [weak self] in
            guard let self else { return }
            let resolved = await self.lifecycle.resolvingCatalogueNutrition(candidate)
            defer { self.isResolvingNutrition = false }
            guard !Task.isCancelled else { return }
            // A correction made while the lookups ran is the user's own
            // judgement and outranks the catalogue.
            guard self.meal == candidate else { return }
            self.meal = resolved
        }
    }

    /// Awaits any in-flight catalogue resolution.
    ///
    /// Resolution is deliberately fire-and-forget in the UI — the confirmation
    /// screen must paint before the lookups land — which makes it a race for
    /// anything wanting to observe the settled result. Tests await this rather
    /// than sleeping.
    func awaitCatalogueResolution() async {
        await resolutionTask?.value
    }

    /// Replaces an item with an analyzer estimate of the named food, for when
    /// the catalogue has no row for it.
    func replaceWithEstimate(named name: String, replacing id: UUID) async throws {
        guard let meal else {
            throw AnalysisViewModelError.missingMeal
        }
        let estimated = try await lifecycle.estimatedItem(named: name, replacing: id)
        self.meal = try lifecycle.correct(estimated, in: meal)
    }

    func retryNow() async {
        guard let requestID else { return }
        phase = .processing
        await lifecycle.retryNow(requestID: requestID)
        await load(requestID: requestID)
    }

    func setConsumedServings(_ servings: Double) throws {
        guard let label = nutritionLabel else {
            throw AnalysisViewModelError.missingAnalysis
        }
        _ = try label.totals(consumedServings: servings)
        consumedServings = servings
    }

    func updateItem(_ item: MealItem) async throws {
        guard let meal else {
            throw AnalysisViewModelError.missingMeal
        }
        self.meal = try lifecycle.correct(item, in: meal)
    }

    func confirm() throws {
        guard let meal else {
            throw AnalysisViewModelError.missingMeal
        }
        self.meal = try lifecycle.confirmAnalysis(
            meal,
            nutritionLabel: nutritionLabel,
            consumedServings: consumedServings,
            confirmedAt: currentDate
        )
        phase = .confirmed
    }

    func saveRecipe(named name: String) async throws -> Recipe {
        guard let meal else {
            throw AnalysisViewModelError.notConfirmed
        }
        return try lifecycle.saveRecipe(from: meal, named: name, at: currentDate)
    }

    func makeBarcodeViewModel() -> BarcodeViewModel {
        lifecycle.makeBarcodeViewModel()
    }

    func recipes() throws -> [Recipe] {
        try lifecycle.recipes()
    }

    func confirm(recipe: Recipe) throws -> Meal {
        let now = currentDate
        return try lifecycle.confirmRecipe(
            recipe,
            at: now,
            localDay: LocalDay.identifier(for: now)
        )
    }

    private var currentDate: Date {
        fixedNow ?? .now
    }

    private func resetMissingAnalysis() {
        phase = .idle
        meal = nil
        nutritionLabel = nil
        clarificationPrompts = []
        isOffline = false
        isConfigurationUnavailable = false
        isTextOnly = false
        errorMessage = "This analysis is no longer available."
    }

    private static func textMessage(for error: Error) -> String {
        if error as? PendingAnalysisQueueError == .invalidHints {
            return "Enter a meal description before asking Fond to analyze it."
        }
        return "The meal description could not be saved for analysis."
    }

    private static func message(for error: Error) -> String {
        switch error {
        case ImageProcessorError.unsupportedImageFormat,
             ImageProcessorError.cannotDecodeImage:
            return "Choose a JPEG, HEIF, or PNG image."
        case ImageProcessorError.unableToMeetSizeLimit:
            return "This image could not be prepared under the 4 MB upload limit."
        case AnalyzerClientError.configurationUnavailable:
            return "Photo analysis isn’t configured in this build. You can keep this photo and search for the food by name."
        default:
            return "The photo could not be saved for analysis."
        }
    }
}
