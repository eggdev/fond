import Foundation
import UIKit

struct MealCaptureRecord: Sendable {
    let pendingAnalysis: PendingAnalysisSnapshot
    let meal: Meal?
}

@MainActor
protocol QuickLogLifecycleServing: AnyObject {
    func submitQuickLog(hints: String) async throws -> QuickLogAcceptance
    func quickLogLifecycleRecords() -> AsyncThrowingStream<[QuickLogLifecycleRecord], Error>
    func quickLogLifecycleRecord(requestID: UUID) async throws -> QuickLogLifecycleRecord?
    func retryQuickLog(requestID: UUID, mealID: UUID) async throws
    func cancelQuickLog(
        requestID: UUID,
        mealID: UUID
    ) async throws -> QuickLogCancellationOutcome
}

@MainActor
final class MealCaptureLifecycle: QuickLogLifecycleServing {
    private let queue: PendingAnalysisQueue
    private let retryCoordinator: AnalysisRetryCoordinator
    private let mealStore: MealStore
    private let recipeStore: RecipeStore
    private let settingsStore: SettingsStore
    private let imageDirectory: URL
    private let barcodeLookup: any BarcodeLookingUp
    private let foodSearch: any FoodSearching
    private let analyzer: any MealAnalyzing

    init(
        database: AppDatabase,
        analyzer: any MealAnalyzing,
        barcodeLookup: any BarcodeLookingUp,
        foodSearch: any FoodSearching = UnavailableFoodSearch(),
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
        self.foodSearch = foodSearch
        self.analyzer = analyzer
    }

    /// Estimates one ingredient from its name, for the case where the food
    /// catalogue has no row for it — homemade dishes, restaurant plates, and
    /// anything USDA simply does not carry.
    ///
    /// Runs the analyzer directly rather than through the durable queue: this
    /// is an interactive correction to a draft the user is looking at, not a
    /// capture that has to survive a relaunch. The result keeps the replaced
    /// item's identity so it lands in place, and carries `modelEstimated`
    /// provenance so the row is honest about where its numbers came from.
    func estimatedItem(named name: String, replacing id: UUID) async throws -> MealItem {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { throw FoodNutritionError.invalidName }
        let result = try await analyzer.analyze(
            requestID: UUID(),
            mode: .meal,
            imageData: nil,
            hints: trimmed
        )
        guard let estimate = result.items.first else {
            throw AnalysisViewModelError.missingAnalysis
        }
        // A proportional basis so the estimate is still adjustable by quantity,
        // exactly like an analyzer item no catalogue could resolve.
        return estimate.mealItem(id: id).withProportionalBasis()
    }

    func makeAnalysisViewModel(fixedNow: Date? = nil) -> AnalysisViewModel {
        AnalysisViewModel(lifecycle: self, fixedNow: fixedNow)
    }

    func makeQuickLogViewModel() -> QuickLogViewModel {
        QuickLogViewModel(lifecycle: self)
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

    func makeLoggedMealEditorViewModel(meal: Meal) -> LoggedMealEditorViewModel {
        LoggedMealEditorViewModel(meal: meal, lifecycle: self)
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


    func submitQuickLog(hints: String) async throws -> QuickLogAcceptance {
        let acceptance = try await queue.acceptQuickLog(hints: hints)
        retryCoordinator.queueDidChange()
        return acceptance
    }

    func quickLogLifecycleRecords() -> AsyncThrowingStream<[QuickLogLifecycleRecord], Error> {
        mealStore.quickLogLifecycleRecords()
    }

    func quickLogLifecycleRecord(requestID: UUID) async throws -> QuickLogLifecycleRecord? {
        let store = mealStore
        return try await Task.detached {
            try store.quickLogLifecycleRecord(requestID: requestID)
        }.value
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

    /// Restates a candidate meal on catalogue nutrition wherever a food can be
    /// matched, and freezes a proportional basis on everything else, so every
    /// item ends up rescalable by quantity.
    ///
    /// Runs when a candidate is presented, never on confirmation: the user
    /// should see the real source before saving, and a slow or failing lookup
    /// must never sit between them and a logged meal.
    func resolvingCatalogueNutrition(_ meal: Meal) async -> Meal {
        guard meal.state == .awaitingConfirmation else { return meal }
        var resolved = meal
        for index in meal.items.indices {
            resolved.items[index] = await resolvedItem(meal.items[index])
        }
        guard resolved != meal else { return meal }
        do {
            // Compare-and-set. Lookups take a network round trip per item, and
            // the user can correct a row or confirm the meal while they run.
            // Writing blindly would overwrite whatever they did with a snapshot
            // taken before they did it.
            // Nothing stored yet means nothing to clobber. A stored row that
            // has moved on means the user acted while the lookups ran, and
            // their edit outranks this snapshot.
            if let stored = try mealStore.fetchMeal(id: meal.id), stored != meal {
                return meal
            }
            try mealStore.saveDraft(resolved)
        } catch {
            // Resolution is enrichment. Failing to persist it must not take
            // the candidate the user is looking at down with it.
            return meal
        }
        return resolved
    }

    private func resolvedItem(_ item: MealItem) async -> MealItem {
        let provenance = item.nutritionProvenance
        // Already authoritative: label and barcode items arrive with a basis.
        guard provenance?.basisCalories == nil else { return item }
        // Already the user's own judgement. A correction outranks the
        // catalogue permanently, so resolution may give it a basis to scale
        // from but must never restate its figures.
        guard provenance?.correctionFields.isEmpty != false else {
            return item.withProportionalBasis()
        }
        guard let candidate = await catalogueMatch(for: item.name),
              let perUnit = candidate.basisPerUnit(item.unit) else {
            return item.withProportionalBasis()
        }
        return item.adoptingCatalogueNutrition(perUnit, from: candidate)
    }

    /// The best catalogue row for `name`, or nil when nothing is a convincing
    /// match.
    ///
    /// Search always returns its top hit, and a vague analyzer name like
    /// "soup" will happily match something unrelated. Adopting that would stamp
    /// an unrelated food's macros onto the row as `catalogResolved` and
    /// `.high` confidence — indistinguishable in the UI from a real match, and
    /// worse than the estimate it replaced. Requiring the names to contain one
    /// another keeps the wrong answer out.
    private func catalogueMatch(for name: String) async -> FoodCandidate? {
        let wanted = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !wanted.isEmpty else { return nil }
        do {
            let candidates = try await foodSearch
                .search(query: wanted, requestID: UUID())
                .candidates
            return candidates.first { candidate in
                let options: String.CompareOptions = [.caseInsensitive, .diacriticInsensitive]
                return candidate.name.range(of: wanted, options: options) != nil
                    || wanted.range(of: candidate.name, options: options) != nil
            }
        } catch {
            // A miss is ordinary: homemade and restaurant foods have no
            // catalogue row. The caller keeps the estimate.
            return nil
        }
    }

    func retryNow(requestID: UUID) async {
        await queue.retryNow(requestID: requestID)
        retryCoordinator.queueDidChange()
    }

    func retryQuickLog(requestID: UUID, mealID: UUID) async throws {
        try await queue.retryQuickLog(requestID: requestID, mealID: mealID)
        retryCoordinator.queueDidChange()
    }

    func cancelQuickLog(
        requestID: UUID,
        mealID: UUID
    ) async throws -> QuickLogCancellationOutcome {
        let outcome = try await queue.cancelQuickLog(
            requestID: requestID,
            mealID: mealID
        )
        retryCoordinator.queueDidChange()
        return outcome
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

    /// Persists an edit to a meal that is already logged.
    func confirmEdited(_ meal: Meal) async throws -> Meal {
        let store = mealStore
        return try await Task.detached {
            try store.saveConfirmed(meal)
            return meal
        }.value
    }

    /// Logs a single resolved food as its own meal. Shared by the barcode path
    /// and by name search — both arrive holding one finished `MealItem`.
    func confirmSingleItem(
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
