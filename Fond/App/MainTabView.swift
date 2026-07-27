import Accessibility
import SwiftUI

struct MainTabView: View {
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOverEnabled
    @Environment(\.accessibilitySwitchControlEnabled) private var switchControlEnabled

    @State private var selectedTab = MainTabSelection.today
    @State private var presentation: LogPresentation?
    @State private var capturePresentation: CapturePresentation?
    @State private var undoQueue = UndoQueueState()
    @State private var quickLogModel: QuickLogViewModel
    @State private var todayScrollState = QuickLogScrollState.top
    @State private var isTodayRoot = true
    @State private var showTabsOverride = QuickLogShowTabsOverride()
    @State private var showsTodayEnergyDetail = false
    @State private var navigationIntentState = QuickLogNavigationIntentState()
    @State private var todayModel: TodayViewModel
    @State private var trendsModel: TrendsViewModel
    @State private var settingsModel: SettingsViewModel
    @State private var planModel: PlanViewModel
    @State private var libraryModel: LibraryViewModel

    @FocusState private var isQuickLogFieldFocused: Bool
    @AccessibilityFocusState private var isCompactLogAccessibilityFocused: Bool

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
        _quickLogModel = State(
            initialValue: dependencies.mealCaptureLifecycle.makeQuickLogViewModel()
        )
        _todayModel = State(initialValue: TodayViewModel(
            mealStore: store,
            fallbackTarget: fallbackTarget,
            settingsStore: settingsStore,
            healthStore: HealthStore(database: dependencies.database)
        ))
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
            Tab("Today", systemImage: "sun.max", value: MainTabSelection.today) {
                NavigationStack {
                    TodayView(
                        model: todayModel,
                        quickLogModel: quickLogModel,
                        showsEnergyDetail: $showsTodayEnergyDetail,
                        quickLogNavigationIntent: navigationIntentState.pending,
                        onChromeScrollStateChange: setTodayScrollState,
                        onUserScrollEnded: { isQuickLogFieldFocused = false },
                        onExplicitNavigation: handleExplicitNavigation,
                        onTodayRootChange: handleTodayRootChange,
                        onQuickLogNavigationReady: completeQuickLogNavigation,
                        editMeal: { presentation = .editing($0) }
                    )
                }
                .toolbar(chromeState.showsNativeTabs ? .visible : .hidden, for: .tabBar)
            }

            Tab("Trends", systemImage: "chart.xyaxis.line", value: MainTabSelection.trends) {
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

            Tab("Plan", systemImage: "target", value: MainTabSelection.plan) {
                NavigationStack {
                    PlanView(model: planModel)
                }
            }

            Tab("Library", systemImage: "books.vertical", value: MainTabSelection.library) {
                NavigationStack {
                    LibraryView(model: libraryModel, settings: settingsModel)
                }
            }
        }
        .tint(FondColor.brass)
        .tabBarMinimizeBehavior(.never)
        .tabViewBottomAccessory(isEnabled: chromeState.showsCompactLog) {
            LogPill(balance: todayModel.calorieBalance) {
                requestQuickLogComposer()
            } longPressAction: {
                requestQuickLogComposer()
            }
            .accessibilityFocused($isCompactLogAccessibilityFocused)
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            bottomSafeAreaContent
        }
        .animation(reduceMotion ? nil : FondMotion.state, value: chromeState)
        .sheet(item: $presentation) { destination in
            switch destination {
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
                    initialRoute: capture.initialRoute,
                    didSave: { meal in
                        enqueueUndo(for: meal)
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
            capturePresentation = CapturePresentation(model: model, initialRoute: nil)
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
        .onChange(of: selectedTab, handleTabSelectionChange)
        .onChange(of: quickLogModel.pendingCompletions) { _, _ in
            drainQuickLogCompletions()
        }
    }

    private var chromeState: QuickLogChromeState {
        QuickLogChromeState.resolve(
            selectedTab: selectedTab,
            isLiveDate: todayModel.localDay == LocalDay.identifier(),
            isTodayRoot: isTodayRoot,
            isComposerFocused: isQuickLogFieldFocused,
            scrollState: todayScrollState,
            showsTabsOverride: showTabsOverride.isActive
        )
    }

    @ViewBuilder
    private var bottomSafeAreaContent: some View {
        if chromeState.showsComposer || undoQueue.current != nil {
            VStack(spacing: FondMetrics.Space.step8) {
                undoLayer

                if chromeState.showsComposer {
                    QuickLogComposer(
                        model: quickLogModel,
                        isFieldFocused: $isQuickLogFieldFocused,
                        onPhoto: { presentCapture(route: .photo) },
                        onScan: { presentCapture(route: .barcode) },
                        onNutritionLabel: { presentCapture(route: .nutritionLabel) },
                        onSearch: presentFoodSearch,
                        onShowTabs: showNativeTabsForAccessibility
                    )
                    .transition(.opacity)
                }
            }
            .padding(.horizontal, FondMetrics.Space.gutter)
            .padding(.top, FondMetrics.Space.step8)
            .padding(.bottom, FondMetrics.Space.step8)
            .background(FondColor.canvas)
        }
    }

    // MARK: - Chrome and navigation

    private func setTodayScrollState(_ state: QuickLogScrollState) {
        if reduceMotion {
            todayScrollState = state
        } else {
            withAnimation(FondMotion.state) {
                todayScrollState = state
            }
        }
    }

    private func handleTodayRootChange(_ isRoot: Bool) {
        isTodayRoot = isRoot
        guard !isRoot else { return }
        isQuickLogFieldFocused = false
    }

    private func handleExplicitNavigation() {
        isQuickLogFieldFocused = false
        showTabsOverride.handle(.explicitNavigation)
        navigationIntentState.cancel()
    }

    private func handleTabSelectionChange(
        _ oldTab: MainTabSelection,
        _ newTab: MainTabSelection
    ) {
        guard oldTab != newTab else { return }
        if navigationIntentState.pending != nil, newTab == .today {
            return
        }
        isQuickLogFieldFocused = false
        showTabsOverride.handle(.leavingOrReturningToday)
        navigationIntentState.cancel()
    }

    private func showNativeTabsForAccessibility() {
        isQuickLogFieldFocused = false
        showTabsOverride.handle(.accessibilityShowTabs)
        Task { @MainActor in
            await Task.yield()
            isCompactLogAccessibilityFocused = true
        }
    }

    private func requestQuickLogComposer() {
        isCompactLogAccessibilityFocused = false
        showsTodayEnergyDetail = false
        isQuickLogFieldFocused = false
        showTabsOverride.handle(.compactLog)
        _ = navigationIntentState.request()
        selectedTab = .today
    }

    private func completeQuickLogNavigation(_ intent: QuickLogNavigationIntent) {
        guard navigationIntentState.acknowledge(generation: intent.generation) else { return }
        showTabsOverride.handle(.compactLog)
        isQuickLogFieldFocused = true
    }

    // MARK: - Undo

    @ViewBuilder
    private var undoLayer: some View {
        if let entry = undoQueue.current {
            UndoToast(
                entry: entry,
                isUndoInFlight: undoQueue.isUndoInFlight,
                failure: undoQueue.failure,
                automaticallyDismisses: undoQueue.allowsAutomaticDismissal(
                    voiceOverEnabled: voiceOverEnabled,
                    switchControlEnabled: switchControlEnabled
                ),
                onUndo: { undoCurrentEntry(expectedMealID: entry.id) },
                onDismiss: { dismissCurrentUndo(expectedMealID: entry.id) }
            )
            .transition(.opacity)
        }
    }

    private func enqueueUndo(for meal: Meal) {
        enqueueUndo(UndoableEntry(
            id: meal.id,
            name: meal.items.first?.name ?? "meal",
            calories: meal.confirmedCalories
        ))
    }

    private func enqueueUndo(_ entry: UndoableEntry) {
        if reduceMotion {
            undoQueue.enqueue(entry)
        } else {
            withAnimation(FondMotion.state) {
                undoQueue.enqueue(entry)
            }
        }
        let queuePosition = undoQueue.count
        let suffix = queuePosition == 1 ? "Undo available." : "Undo queued, position \(queuePosition)."
        AccessibilityNotification.Announcement("Logged \(entry.name). \(suffix)").post()
    }

    private func drainQuickLogCompletions() {
        let completions = quickLogModel.drainCompletions()
        for completion in completions {
            enqueueUndo(UndoableEntry(
                id: completion.mealID,
                name: completion.displayName.isEmpty ? "meal" : completion.displayName,
                calories: completion.confirmedCalories
            ))
        }
    }

    private func undoCurrentEntry(expectedMealID: UUID) {
        guard let entry = undoQueue.beginUndo(expectedMealID: expectedMealID) else { return }
        let store = mealStore
        Task {
            do {
                try await Task.detached { try store.deleteMeal(id: entry.id) }.value
                guard undoQueue.completeUndo(mealID: entry.id) else { return }
                refreshAfterChange()
            } catch {
                _ = undoQueue.failUndo(mealID: entry.id)
            }
        }
    }

    private func dismissCurrentUndo(expectedMealID: UUID) {
        if reduceMotion {
            _ = undoQueue.dismissCurrent(expectedMealID: expectedMealID)
        } else {
            withAnimation(FondMotion.state) {
                _ = undoQueue.dismissCurrent(expectedMealID: expectedMealID)
            }
        }
    }

    // MARK: - Presentations and refresh

    private func logSearched(_ item: MealItem) {
        do {
            let meal = try captureLifecycle.confirmSingleItem(
                item: item,
                at: .now,
                localDay: LocalDay.identifier()
            )
            enqueueUndo(for: meal)
            refreshAfterChange()
        } catch {
            // The search surface has already dismissed; the day remains unchanged.
        }
    }

    private func presentCapture(route: CaptureInitialRoute? = nil) {
        handleExplicitNavigation()
        capturePresentation = CapturePresentation(
            model: captureLifecycle.makeAnalysisViewModel(),
            initialRoute: route
        )
    }

    private func presentFoodSearch() {
        handleExplicitNavigation()
        presentation = .foodSearch
    }

    private func refreshAfterChange() {
        Task {
            await todayModel.refresh()
            await todayModel.loadRail(around: todayModel.localDay)
            await planModel.load()
            await libraryModel.load()
        }
    }

    private struct CapturePresentation: Identifiable {
        let id = UUID()
        let model: AnalysisViewModel
        let initialRoute: CaptureInitialRoute?
    }

    private enum LogPresentation: Identifiable {
        case editing(Meal)
        case foodSearch

        var id: String {
            switch self {
            case .editing(let meal): "editing-\(meal.id.uuidString)"
            case .foodSearch: "food-search"
            }
        }
    }
}
