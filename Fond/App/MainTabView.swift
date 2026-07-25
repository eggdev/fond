import SwiftUI

struct MainTabView: View {
    @Environment(\.scenePhase) private var scenePhase

    @State private var selectedTab = TabSelection.today
    @State private var presentation: LogPresentation?
    @State private var capturePresentation: CapturePresentation?
    @State private var undoableEntry: UndoableEntry?
    @State private var todayModel: TodayViewModel
    @State private var historyModel: HistoryViewModel
    @State private var trendsModel: TrendsViewModel
    @State private var settingsModel: SettingsViewModel
    @State private var planModel: PlanViewModel
    @State private var libraryModel: LibraryViewModel

    private let captureLifecycle: MealCaptureLifecycle
    private let captureCamera: any CaptureCameraProviding
    private let healthRefresh: HealthRefreshCoordinator
    private let mealStore: MealStore
    private let foodSearch: any FoodSearching

    init(
        dependencies: AppDependencies,
        fallbackTarget: DailyTarget?,
        onReset: @escaping @MainActor () -> Void
    ) {
        let store = MealStore(database: dependencies.database)
        let settingsStore = SettingsStore(database: dependencies.database)
        mealStore = store
        captureLifecycle = dependencies.mealCaptureLifecycle
        captureCamera = dependencies.captureCamera
        healthRefresh = dependencies.healthRefresh
        foodSearch = dependencies.foodSearch
        _todayModel = State(initialValue: TodayViewModel(
            mealStore: store,
            fallbackTarget: fallbackTarget,
            settingsStore: settingsStore,
            healthStore: HealthStore(database: dependencies.database)
        ))
        _historyModel = State(initialValue: HistoryViewModel(mealStore: store))
        _trendsModel = State(initialValue: TrendsViewModel(
            targetStore: TargetStore(database: dependencies.database)
        ))
        _settingsModel = State(initialValue: SettingsViewModel(
            settingsStore: SettingsStore(database: dependencies.database),
            exporter: dependencies.dataExporter,
            resetService: dependencies.resetService,
            healthDataAvailable: dependencies.healthDataAvailable,
            didReset: onReset
        ))
        _planModel = State(initialValue: PlanViewModel(
            settingsStore: SettingsStore(database: dependencies.database),
            targetStore: TargetStore(database: dependencies.database),
            healthStore: HealthStore(database: dependencies.database)
        ))
        _libraryModel = State(initialValue: LibraryViewModel(
            recipeStore: RecipeStore(database: dependencies.database),
            healthStore: HealthStore(database: dependencies.database),
            settingsStore: SettingsStore(database: dependencies.database),
            healthDataAvailable: dependencies.healthDataAvailable
        ))
    }

    var body: some View {
        TabView(selection: $selectedTab) {
            Tab("Today", systemImage: "sun.max", value: TabSelection.today) {
                NavigationStack {
                    TodayView(
                        model: todayModel,
                        addMeal: { presentation = .foodSearch },
                        capturePhoto: presentCapture,
                        editMeal: { presentation = .editing($0) }
                    )
                }
            }

            Tab("Trends", systemImage: "chart.xyaxis.line", value: TabSelection.trends) {
                NavigationStack {
                    TrendsView(
                        model: trendsModel,
                        refresh: {
                            await healthRefresh.refresh()
                            await trendsModel.load()
                        }
                    )
                }
            }

            Tab("Plan", systemImage: "target", value: TabSelection.plan) {
                NavigationStack {
                    PlanView(model: planModel)
                }
            }

            Tab("Library", systemImage: "books.vertical", value: TabSelection.library) {
                NavigationStack {
                    LibraryView(model: libraryModel, settings: settingsModel)
                }
            }
        }
        .tint(FondColor.brass)
        // The system supplies the accessory's material. Adding a background here
        // would nest glass inside glass and read as a seam.
        .tabViewBottomAccessory {
            LogPill(balance: todayModel.calorieBalance) {
                presentation = .logSheet
            } longPressAction: {
                presentCapture()
            }
        }
        .overlay(alignment: .bottom) { undoLayer }
        // One sheet modifier, not three. SwiftUI reliably honours a single
        // sheet presentation per view; stacking several leaves the later ones
        // rendering but inert — their controls appear and report as hittable
        // while never receiving the tap.
        .sheet(item: $presentation) { destination in
            switch destination {
            case .logSheet:
                LogSheet(
                    savedMeals: libraryModel.savedMeals,
                    likelyOccasion: MealOccasion(consumedAt: .now),
                    onPhoto: {
                        presentation = nil
                        presentCapture()
                    },
                    onScan: {
                        presentation = nil
                        presentCapture()
                    },
                    onSearch: { presentation = .foodSearch },
                    onLogSaved: { recipe in logSaved(recipe) }
                )
                .task { await libraryModel.load() }

            case .editing(let meal):
                NavigationStack {
                    LoggedMealEditor(
                        model: captureLifecycle.makeLoggedMealEditorViewModel(meal: meal),
                        foodSearch: foodSearch,
                        didSave: { _ in refreshAfterChange() }
                    )
                }
                .presentationBackground(FondColor.canvas)

            case .foodSearch:
                NavigationStack {
                    FoodSearchView(
                        search: foodSearch,
                        remainingBefore: todayModel.caloriesRemaining,
                        onConfirm: { item in
                            presentation = nil
                            logSearched(item)
                        },
                        onUnavailable: {
                            presentation = nil
                            presentCapture()
                        }
                    )
                }
                .presentationBackground(FondColor.canvas)
            }
        }
        .fullScreenCover(item: $capturePresentation) { capture in
            NavigationStack {
                CaptureView(
                    model: capture.model,
                    captureCamera: captureCamera,
                    didSave: { meal in
                        offerUndo(for: meal)
                        refreshAfterChange()
                    },
                    openFoodSearch: {
                        Task { @MainActor in
                            await Task.yield()
                            presentation = .foodSearch
                        }
                    },
                    foodSearch: foodSearch
                )
            }
        }
        .task {
            captureLifecycle.activate()
            guard capturePresentation == nil,
                  let model = await captureLifecycle.recoverLatestAnalysis()
            else { return }
            capturePresentation = CapturePresentation(model: model)
        }
        .task(id: scenePhase) {
            guard scenePhase == .active else { return }
            await todayModel.rollover(to: LocalDay.identifier())
            await healthRefresh.activate()
            await trendsModel.load()
            while !Task.isCancelled {
                let delay = max(
                    1,
                    LocalDay.startOfNextDay(after: .now).timeIntervalSinceNow
                )
                do {
                    try await Task.sleep(for: .seconds(delay))
                } catch {
                    return
                }
                await todayModel.rollover(to: LocalDay.identifier())
                await healthRefresh.refresh()
                await trendsModel.load()
            }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active {
                captureLifecycle.activate()
            } else {
                captureLifecycle.deactivate()
            }
        }
    }

    // MARK: - Undo

    @ViewBuilder
    private var undoLayer: some View {
        if let undoableEntry {
            UndoToast(
                entry: undoableEntry,
                onUndo: { undo(undoableEntry) },
                onDismiss: { self.undoableEntry = nil }
            )
            .padding(.horizontal, FondMetrics.Space.gutter)
            // Clears the accessory and the tab bar beneath it.
            .padding(.bottom, 140)
            .transition(.opacity)
        }
    }

    private func offerUndo(for meal: Meal) {
        withAnimation(FondMotion.state) {
            undoableEntry = UndoableEntry(
                id: meal.id,
                name: meal.items.first?.name ?? "meal",
                calories: meal.confirmedCalories
            )
        }
    }

    private func undo(_ entry: UndoableEntry) {
        let store = mealStore
        Task {
            try? await Task.detached { try store.deleteMeal(id: entry.id) }.value
            withAnimation(FondMotion.state) { undoableEntry = nil }
            refreshAfterChange()
        }
    }

    // MARK: - Helpers

    /// Logs a saved meal outright, which is what the design's one-tap recents
    /// promise. The undo toast is the safety net for a mistap.
    private func logSaved(_ recipe: Recipe) {
        let store = mealStore
        let meal = Meal(
            id: UUID(),
            consumedAt: .now,
            localDay: LocalDay.identifier(),
            mode: .manual,
            state: .confirmed,
            items: recipe.items.map { $0.mealItem() },
            confirmedAt: .now
        )

        Task {
            do {
                try await Task.detached { try store.saveConfirmed(meal) }.value
                offerUndo(for: meal)
                refreshAfterChange()
            } catch {
                // The sheet has already dismissed; the day simply does not change.
            }
        }
    }

    /// Logs one catalogue food as its own meal, the same way a barcode scan
    /// does — by the time it arrives the item is already fully resolved.
    private func logSearched(_ item: MealItem) {
        do {
            let meal = try captureLifecycle.confirmSingleItem(
                item: item,
                at: .now,
                localDay: LocalDay.identifier()
            )
            offerUndo(for: meal)
            refreshAfterChange()
        } catch {
            // The sheet has already dismissed; the day simply does not change.
        }
    }

    private func presentCapture() {
        capturePresentation = CapturePresentation(
            model: captureLifecycle.makeAnalysisViewModel()
        )
    }

    private func refreshAfterChange() {
        Task {
            await todayModel.refresh()
            await historyModel.refresh()
            await planModel.load()
            await libraryModel.load()
        }
    }

    private enum TabSelection: Hashable {
        case today
        case trends
        case plan
        case library
    }

    private struct CapturePresentation: Identifiable {
        let id = UUID()
        let model: AnalysisViewModel
    }

    /// The one thing this shell can have on screen over the tabs.
    ///
    /// Modelled as a single value rather than a handful of booleans so there is
    /// exactly one sheet modifier to drive, and so two destinations can never
    /// both believe they are showing.
    private enum LogPresentation: Identifiable {
        case logSheet
        case editing(Meal)
        case foodSearch

        var id: String {
            switch self {
            case .logSheet: "log-sheet"
            case .editing(let meal): "editing-\(meal.id.uuidString)"
            case .foodSearch: "food-search"
            }
        }
    }
}
