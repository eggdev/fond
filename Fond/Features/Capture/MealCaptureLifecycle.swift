import Foundation
import UIKit

struct MealCaptureRecord: Sendable {
    let pendingAnalysis: PendingAnalysisSnapshot
    let meal: Meal?
}

@MainActor
final class MealCaptureLifecycle {
    private let queue: PendingAnalysisQueue
    private let retryCoordinator: AnalysisRetryCoordinator
    private let mealStore: MealStore
    private let recipeStore: RecipeStore
    private let settingsStore: SettingsStore
    private let imageDirectory: URL
    private let barcodeLookup: any BarcodeLookingUp

    init(
        database: AppDatabase,
        analyzer: any MealAnalyzing,
        barcodeLookup: any BarcodeLookingUp,
        imageDirectory: URL,
        fixedNow: Date? = nil,
        sleepUntil: @escaping @Sendable (Date) async throws -> Void = AnalysisRetryCoordinator.sleepUntil
    ) {
        let queue = PendingAnalysisQueue(
            database: database,
            analyzer: analyzer,
            imageDirectory: imageDirectory,
            fixedNow: fixedNow
        )
        self.queue = queue
        retryCoordinator = AnalysisRetryCoordinator(
            queue: queue,
            now: { fixedNow ?? .now },
            sleepUntil: sleepUntil
        )
        mealStore = MealStore(database: database)
        recipeStore = RecipeStore(database: database)
        settingsStore = SettingsStore(database: database)
        self.imageDirectory = imageDirectory
        self.barcodeLookup = barcodeLookup
    }

    func makeAnalysisViewModel(fixedNow: Date? = nil) -> AnalysisViewModel {
        AnalysisViewModel(lifecycle: self, fixedNow: fixedNow)
    }

    func makeBarcodeViewModel(
        now: @escaping @Sendable () -> Date = { .now },
        localDayAtSave: @escaping @Sendable (Date) -> String = { LocalDay.identifier(for: $0) }
    ) -> BarcodeViewModel {
        BarcodeViewModel(
            lookup: barcodeLookup,
            lifecycle: self,
            now: now,
            localDayAtSave: localDayAtSave
        )
    }

    func makeMealEditorViewModel(
        meal: Meal? = nil,
        localDay: String? = nil,
        now: @escaping @Sendable () -> Date = Date.init,
        localDayAtSave: (@Sendable (Date) -> String)? = nil
    ) -> MealEditorViewModel {
        MealEditorViewModel(
            lifecycle: self,
            meal: meal,
            localDay: localDay,
            now: now,
            localDayAtSave: localDayAtSave
        )
    }

    func activate() {
        retryCoordinator.activate()
    }

    func deactivate() {
        retryCoordinator.deactivate()
    }

    func recoverLatestAnalysis() async -> AnalysisViewModel? {
        guard let requestID = await queue.latestRecoverableRequestID() else {
            return nil
        }
        let model = makeAnalysisViewModel()
        await model.load(requestID: requestID)
        return model
    }

    func submit(
        imageData: Data,
        mode: MealCaptureMode,
        hints: String?
    ) async throws -> UUID {
        let processed = try ImageProcessor().process(data: imageData)
        return try await enqueue(
            processedJPEG: processed.data,
            mode: mode,
            hints: hints
        )
    }

    func submit(
        image: UIImage,
        mode: MealCaptureMode,
        hints: String?
    ) async throws -> UUID {
        let processed = try ImageProcessor().process(image: image)
        return try await enqueue(
            processedJPEG: processed.data,
            mode: mode,
            hints: hints
        )
    }

    func submitText(hints: String) async throws -> UUID {
        let requestID = try await queue.enqueueText(mealID: UUID(), hints: hints)
        retryCoordinator.queueDidChange()
        return requestID
    }

    func load(requestID: UUID) async throws -> MealCaptureRecord? {
        guard let snapshot = await queue.snapshot(requestID: requestID) else {
            return nil
        }
        return MealCaptureRecord(
            pendingAnalysis: snapshot,
            meal: try mealStore.fetchMeal(id: snapshot.mealID)
        )
    }

    func retryNow(requestID: UUID) async {
        await queue.retryNow(requestID: requestID)
        retryCoordinator.queueDidChange()
    }

    func correct(_ item: MealItem, in meal: Meal) throws -> Meal {
        guard meal.state == .awaitingConfirmation else {
            throw AnalysisViewModelError.cannotEditConfirmedMeal
        }
        guard let index = meal.items.firstIndex(where: { $0.id == item.id }) else {
            throw AnalysisViewModelError.itemNotFound
        }
        var corrected = meal
        corrected.items[index] = item
        try mealStore.saveDraft(corrected)
        return corrected
    }

    func confirmAnalysis(
        _ candidate: Meal,
        nutritionLabel: NutritionLabelAnalysis?,
        consumedServings: Double,
        confirmedAt: Date
    ) throws -> Meal {
        guard candidate.state == .awaitingConfirmation else {
            throw AnalysisViewModelError.cannotEditConfirmedMeal
        }
        var meal = candidate
        if let nutritionLabel {
            meal.items = [try nutritionLabel.mealItem(consumedServings: consumedServings)]
        }
        let total = meal.confirmedCalories
        guard total.isFinite else {
            throw AnalysisViewModelError.missingAnalysis
        }
        meal.calorieRange = CalorieRange(lower: total, upper: total)
        meal.state = .confirmed
        meal.confirmedAt = confirmedAt
        let policy = try settingsStore.value(
            for: ImageRetentionPolicy.settingsKey,
            as: ImageRetentionPolicy.self
        ) ?? .retain
        return try mealStore.saveConfirmed(
            meal,
            imagePolicy: policy,
            imageDirectory: imageDirectory
        )
    }

    func confirmManual(_ meal: Meal) async throws -> Meal {
        let store = mealStore
        return try await Task.detached {
            try store.saveConfirmed(meal)
            return meal
        }.value
    }

    func confirmBarcode(
        item: MealItem,
        at timestamp: Date,
        localDay: String
    ) throws -> Meal {
        let meal = Meal(
            id: UUID(),
            consumedAt: timestamp,
            localDay: localDay,
            mode: .manual,
            state: .confirmed,
            items: [item],
            calorieRange: CalorieRange(lower: item.calories, upper: item.calories),
            imageRelativePath: nil,
            analysisSchemaVersion: nil,
            confirmedAt: timestamp
        )
        try mealStore.saveConfirmed(meal)
        return meal
    }

    func confirmRecipe(
        _ recipe: Recipe,
        at timestamp: Date,
        localDay: String
    ) throws -> Meal {
        let meal = Meal(
            id: UUID(),
            consumedAt: timestamp,
            localDay: localDay,
            mode: .manual,
            state: .confirmed,
            items: recipe.items.map { $0.mealItem() },
            calorieRange: nil,
            imageRelativePath: nil,
            analysisSchemaVersion: nil,
            confirmedAt: timestamp
        )
        try mealStore.saveConfirmed(meal)
        return meal
    }

    func recipes() throws -> [Recipe] {
        try recipeStore.fetchAll()
    }

    func saveRecipe(from meal: Meal, named name: String, at timestamp: Date) throws -> Recipe {
        guard meal.state == .confirmed else {
            throw AnalysisViewModelError.notConfirmed
        }
        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedName.isEmpty else {
            throw AnalysisViewModelError.emptyRecipeName
        }
        let recipe = Recipe(
            name: trimmedName,
            createdAt: timestamp,
            updatedAt: timestamp,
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

    private func enqueue(
        processedJPEG: Data,
        mode: MealCaptureMode,
        hints: String?
    ) async throws -> UUID {
        let requestID = try await queue.enqueue(
            mealID: UUID(),
            processedJPEG: processedJPEG,
            mode: mode,
            hints: hints
        )
        retryCoordinator.queueDidChange()
        return requestID
    }
}
