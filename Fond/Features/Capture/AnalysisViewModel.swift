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

    private(set) var errorMessage: String?
    var consumedServings = 1.0

    private let queue: PendingAnalysisQueue
    private let mealStore: MealStore
    private let recipeStore: RecipeStore
    private let fixedNow: Date?
    private let queueDidChange: @MainActor () -> Void
    private let settingsStore: SettingsStore?
    private let imageDirectory: URL?


    init(
        queue: PendingAnalysisQueue,
        mealStore: MealStore,
        recipeStore: RecipeStore,
        settingsStore: SettingsStore? = nil,
        imageDirectory: URL? = nil,
        fixedNow: Date? = nil,
        queueDidChange: @escaping @MainActor () -> Void = {}
    ) {
        self.queue = queue
        self.mealStore = mealStore
        self.recipeStore = recipeStore
        self.settingsStore = settingsStore
        self.imageDirectory = imageDirectory
        self.fixedNow = fixedNow
        self.queueDidChange = queueDidChange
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
        isTextOnly = false
        phase = .processing
        errorMessage = nil
        do {
            let processed = try ImageProcessor().process(data: imageData)
            let mealID = UUID()
            let newRequestID = try await queue.enqueue(
                mealID: mealID,
                processedJPEG: processed.data,
                mode: mode,
                hints: hints
            )
            queueDidChange()
            await load(requestID: newRequestID)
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
        isTextOnly = false
        phase = .processing
        errorMessage = nil
        do {
            let processed = try ImageProcessor().process(image: image)
            let mealID = UUID()
            let newRequestID = try await queue.enqueue(
                mealID: mealID,
                processedJPEG: processed.data,
                mode: mode,
                hints: hints
            )
            queueDidChange()
            await load(requestID: newRequestID)
        } catch {
            phase = .idle
            errorMessage = Self.message(for: error)
        }
    }

    func submitText(hints: String) async {
        phase = .processing
        isTextOnly = true
        errorMessage = nil
        do {
            let newRequestID = try await queue.enqueueText(
                mealID: UUID(),
                hints: hints
            )
            queueDidChange()
            await load(requestID: newRequestID)
        } catch {
            phase = .idle
            errorMessage = Self.textMessage(for: error)
        }
    }

    func load(requestID: UUID) async {
        self.requestID = requestID
        guard let snapshot = await queue.snapshot(requestID: requestID) else {
            phase = .idle
            meal = nil
            nutritionLabel = nil
            clarificationPrompts = []
            isOffline = false
            isConfigurationUnavailable = false
            isTextOnly = false
            errorMessage = "This analysis is no longer available."
            return
        }
        do {
            meal = try mealStore.fetchMeal(id: snapshot.mealID)
        } catch {
            phase = .idle
            errorMessage = "The saved meal could not be opened."
            return
        }
        nutritionLabel = snapshot.result?.nutritionLabel
        clarificationPrompts = snapshot.result?.clarificationPrompts ?? []
        isOffline = snapshot.lastErrorCode?.hasPrefix("network_") == true
        isConfigurationUnavailable = snapshot.lastErrorCode == "configuration_unavailable"
        isTextOnly = snapshot.imageRelativePath == nil
        switch snapshot.status {
        case .pending, .processing:
            phase = .waitingForRetry
            if isConfigurationUnavailable {
                errorMessage = "Private analysis isn’t configured in this build. Your saved entry remains available for manual logging."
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
                errorMessage = "Private analysis isn’t configured in this build. Your saved entry remains available for manual logging."
            } else {
                errorMessage = isTextOnly
                    ? "Your meal description is still saved. Retry when you are ready."
                    : "The photo is still saved. Retry when you are ready."
            }
        case .completed:
            if meal?.state == .confirmed {
                phase = .confirmed
            } else {
                phase = .awaitingConfirmation
            }
            errorMessage = nil
        }
    }

    func retryNow() async {
        guard let requestID else { return }
        phase = .processing
        await queue.retryNow(requestID: requestID)
        queueDidChange()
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
        guard var meal else {
            throw AnalysisViewModelError.missingMeal
        }
        guard meal.state == .awaitingConfirmation else {
            throw AnalysisViewModelError.cannotEditConfirmedMeal
        }
        guard let index = meal.items.firstIndex(where: { $0.id == item.id }) else {
            throw AnalysisViewModelError.itemNotFound
        }
        meal.items[index] = item
        try mealStore.saveDraft(meal)
        self.meal = meal
    }

    func confirm() async throws {
        guard var meal else {
            throw AnalysisViewModelError.missingMeal
        }
        guard meal.state == .awaitingConfirmation else {
            throw AnalysisViewModelError.cannotEditConfirmedMeal
        }
        if let nutritionLabel {
            meal.items = [try nutritionLabel.mealItem(consumedServings: consumedServings)]
        }
        let total = meal.items.reduce(0) { $0 + $1.calories }
        guard total.isFinite else {
            throw AnalysisViewModelError.missingAnalysis
        }
        meal.calorieRange = CalorieRange(lower: total, upper: total)
        meal.state = .confirmed
        meal.confirmedAt = currentDate
        if let settingsStore, let imageDirectory {
            let policy = try settingsStore.value(
                for: ImageRetentionPolicy.settingsKey,
                as: ImageRetentionPolicy.self
            ) ?? .retain
            meal = try mealStore.saveConfirmed(
                meal,
                imagePolicy: policy,
                imageDirectory: imageDirectory
            )
        } else {
            try mealStore.saveConfirmed(meal)
        }
        self.meal = meal
        phase = .confirmed
    }

    func saveRecipe(named name: String) async throws -> Recipe {
        guard let meal, meal.state == .confirmed else {
            throw AnalysisViewModelError.notConfirmed
        }
        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedName.isEmpty else {
            throw AnalysisViewModelError.emptyRecipeName
        }
        let now = currentDate
        let recipe = Recipe(
            name: trimmedName,
            createdAt: now,
            updatedAt: now,
            items: meal.items.map { item in
                RecipeItem(
                    name: item.name,
                    amount: item.amount,
                    unit: item.unit,
                    calories: item.calories,
                    proteinGrams: item.proteinGrams,
                    carbohydrateGrams: item.carbohydrateGrams,
                    fatGrams: item.fatGrams
                )
            }
        )
        try recipeStore.save(recipe)
        return recipe
    }

    private var currentDate: Date {
        fixedNow ?? .now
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
            return "Photo analysis isn’t configured in this build. You can keep this photo and enter the meal manually."
        default:
            return "The photo could not be saved for analysis."
        }
    }
}
