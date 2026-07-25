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

    private let captureLifecycle: MealCaptureLifecycle
    private let captureCamera: any CaptureCameraProviding
    private let healthRefresh: HealthRefreshCoordinator

    init(
        dependencies: AppDependencies,
        fallbackTarget: DailyTarget?,
        onReset: @escaping @MainActor () -> Void
    ) {
        let store = MealStore(database: dependencies.database)
        let settingsStore = SettingsStore(database: dependencies.database)
        captureLifecycle = dependencies.mealCaptureLifecycle
        captureCamera = dependencies.captureCamera
        healthRefresh = dependencies.healthRefresh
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
                        capturePresentation = CapturePresentation(
                            model: captureLifecycle.makeAnalysisViewModel()
                        )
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
                    model: captureLifecycle.makeMealEditorViewModel(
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
                    captureCamera: captureCamera,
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
