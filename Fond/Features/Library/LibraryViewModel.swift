import Foundation
import Observation

/// A shelf in the library: how many items it holds, or that it is not built yet.
enum LibraryShelf: Equatable, Sendable {
    case available(count: Int)
    case comingSoon
}

@MainActor
@Observable
final class LibraryViewModel {
    private(set) var savedMeals: [Recipe] = []
    private(set) var latestWeightKilograms: Double?
    private(set) var displayUnits: DisplayUnits = .imperial
    private(set) var errorMessage: String?
    var searchText = ""

    let healthAvailabilityLabel: String

    private let recipeStore: RecipeStore
    private let healthStore: HealthStore
    private let settingsStore: SettingsStore

    init(
        recipeStore: RecipeStore,
        healthStore: HealthStore,
        settingsStore: SettingsStore,
        healthDataAvailable: Bool
    ) {
        self.recipeStore = recipeStore
        self.healthStore = healthStore
        self.settingsStore = settingsStore
        self.healthAvailabilityLabel = healthDataAvailable
            ? "Apple Health"
            : "Unavailable on this device"
    }

    // MARK: - Derived

    /// Saved meals matching the search box, case- and diacritic-insensitively so
    /// "cafe" finds "Café latte".
    var filteredSavedMeals: [Recipe] {
        let query = searchText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !query.isEmpty else { return savedMeals }
        return savedMeals.filter {
            $0.name.range(of: query, options: [.caseInsensitive, .diacriticInsensitive]) != nil
        }
    }

    var savedMealsShelf: LibraryShelf { .available(count: savedMeals.count) }

    /// Weight in the person's chosen units, or nil before any weigh-in.
    var latestWeightDescription: String? {
        guard let kilograms = latestWeightKilograms else { return nil }
        switch displayUnits {
        case .imperial:
            let pounds = kilograms * TargetWeightRange.poundsPerKilogram
            return "\(pounds.formatted(.number.precision(.fractionLength(1)))) lb"
        case .metric:
            return "\(kilograms.formatted(.number.precision(.fractionLength(1)))) kg"
        }
    }

    // MARK: - Loading

    func load() async {
        let recipeStore = recipeStore
        let healthStore = healthStore
        let settingsStore = settingsStore

        do {
            let loaded = try await Task.detached {
                (
                    try recipeStore.fetchAll(),
                    try healthStore.latestObservation(metric: .bodyMass)?.value,
                    try settingsStore.value(for: GoalSettings.settingsKey, as: GoalSettings.self)?.displayUnits
                )
            }.value

            savedMeals = loaded.0
            latestWeightKilograms = loaded.1
            displayUnits = loaded.2 ?? .imperial
            errorMessage = nil
        } catch {
            errorMessage = "Your library could not be loaded."
        }
    }

    func deleteSavedMeal(id: UUID) async {
        let recipeStore = recipeStore
        do {
            try await Task.detached { try recipeStore.delete(id: id) }.value
            await load()
        } catch {
            errorMessage = "That saved meal could not be removed."
        }
    }
}
