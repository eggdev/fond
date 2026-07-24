import SwiftUI

struct MainTabView: View {
    @Environment(\.scenePhase) private var scenePhase

    @State private var selectedTab = Tab.today
    @State private var editorPresentation: EditorPresentation?
    @State private var capturePresentation: CapturePresentation?
    @State private var showsSettings = false
    @State private var todayModel: TodayViewModel
    @State private var historyModel: HistoryViewModel
    @State private var trendsModel: TrendsViewModel
    @State private var settingsModel: SettingsViewModel

    private let mealStore: MealStore
    private let recipeStore: RecipeStore
    private let analysisQueue: PendingAnalysisQueue
    private let captureSource: CaptureSource
    private let barcodeLookup: any BarcodeLookingUp
    private let retryCoordinator: AnalysisRetryCoordinator
    private let healthRefresh: HealthRefreshCoordinator
    private let settingsStore: SettingsStore
    private let imageDirectory: URL
    private let onReset: @MainActor () -> Void

    init(
        dependencies: AppDependencies,
        fallbackTarget: DailyTarget?,
        onReset: @escaping @MainActor () -> Void
    ) {
        let store = MealStore(database: dependencies.database)
        mealStore = store
        recipeStore = RecipeStore(database: dependencies.database)
        captureSource = dependencies.captureSource
        barcodeLookup = dependencies.barcodeLookup
        healthRefresh = dependencies.healthRefresh
        settingsStore = SettingsStore(database: dependencies.database)
        imageDirectory = dependencies.mealImageDirectory
        self.onReset = onReset
        let queue = PendingAnalysisQueue(
            database: dependencies.database,
            analyzer: dependencies.analyzer,
            imageDirectory: dependencies.mealImageDirectory
        )
        analysisQueue = queue
        retryCoordinator = AnalysisRetryCoordinator(queue: queue)
        _todayModel = State(initialValue: TodayViewModel(
            mealStore: store,
            fallbackTarget: fallbackTarget,
            settingsStore: settingsStore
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
    }

    var body: some View {
        TabView(selection: $selectedTab) {
            NavigationStack {
                TodayView(
                    model: todayModel,
                    addMeal: { editorPresentation = EditorPresentation(meal: nil) },
                    capturePhoto: {
                        capturePresentation = CapturePresentation(model: AnalysisViewModel(
                            queue: analysisQueue,
                            mealStore: mealStore,
                            recipeStore: recipeStore,
                            settingsStore: settingsStore,
                            imageDirectory: imageDirectory,
                            queueDidChange: { retryCoordinator.queueDidChange() }
                        ))
                    },
                    editMeal: { editorPresentation = EditorPresentation(meal: $0) }
                )
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button {
                            showsSettings = true
                        } label: {
                            Label("Settings", systemImage: "gearshape")
                        }
                        .accessibilityHint("Opens health, goal, privacy, export, and reset settings")
                        .accessibilityIdentifier("open-settings")
                    }
                }
            }
            .toolbarBackground(AppPalette.paper, for: .tabBar)
            .toolbarBackground(.visible, for: .tabBar)
            .tag(Tab.today)
            .tabItem { Label("Today", systemImage: "sun.max") }

            NavigationStack {
                HistoryView(
                    model: historyModel,
                    editMeal: { editorPresentation = EditorPresentation(meal: $0) }
                )
            }
            .toolbarBackground(AppPalette.paper, for: .tabBar)
            .toolbarBackground(.visible, for: .tabBar)
            .tag(Tab.history)
            .tabItem { Label("History", systemImage: "clock.arrow.circlepath") }

            NavigationStack {
                TrendsView(
                    model: trendsModel,
                    refresh: {
                        await healthRefresh.refresh()
                        await trendsModel.load()
                    }
                )
            }
            .toolbarBackground(AppPalette.paper, for: .tabBar)
            .toolbarBackground(.visible, for: .tabBar)
            .tag(Tab.trends)
            .tabItem { Label("Trends", systemImage: "chart.xyaxis.line") }
        }
        .tint(AppPalette.terracotta)
        .sheet(isPresented: $showsSettings, onDismiss: {
            Task {
                await todayModel.refresh()
                await trendsModel.load()
            }
        }) {
            SettingsView(model: settingsModel)
                .presentationBackground(AppPalette.paper)
        }
        .sheet(item: $editorPresentation) { presentation in
            NavigationStack {
                ManualMealEditor(
                    model: MealEditorViewModel(
                        mealStore: mealStore,
                        meal: presentation.meal,
                        localDay: todayModel.localDay,
                        localDayAtSave: { LocalDay.identifier(for: $0) }
                    ),
                    didSave: { _ in
                        Task {
                            await todayModel.refresh()
                            await historyModel.refresh()
                        }
                    }
                )
            }
            .presentationBackground(AppPalette.paper)
        }
        .fullScreenCover(item: $capturePresentation) { presentation in
            NavigationStack {
                CaptureView(
                    model: presentation.model,
                    mealStore: mealStore,
                    recipeStore: recipeStore,
                    captureSource: captureSource,
                    barcodeLookup: barcodeLookup,
                    didSave: { _ in
                        Task {
                            await todayModel.refresh()
                            await historyModel.refresh()
                        }
                    },
                    openManual: {
                        Task { @MainActor in
                            await Task.yield()
                            editorPresentation = EditorPresentation(meal: nil)
                        }
                    }
                )
            }
        }
        .task {
            retryCoordinator.activate()
            guard capturePresentation == nil,
                  let requestID = await analysisQueue.latestRecoverableRequestID()
            else { return }
            let model = AnalysisViewModel(
                queue: analysisQueue,
                mealStore: mealStore,
                recipeStore: recipeStore,
                settingsStore: settingsStore,
                imageDirectory: imageDirectory,
                queueDidChange: { retryCoordinator.queueDidChange() }
            )
            await model.load(requestID: requestID)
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
                retryCoordinator.activate()
            } else {
                retryCoordinator.deactivate()
            }
        }
    }

    private enum Tab: Hashable {
        case today
        case history
        case trends
    }

    private struct EditorPresentation: Identifiable {
        let id = UUID()
        let meal: Meal?
    }

    private struct CapturePresentation: Identifiable {
        let id = UUID()
        let model: AnalysisViewModel
    }
}
