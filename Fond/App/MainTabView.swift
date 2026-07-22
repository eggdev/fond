import SwiftUI

struct MainTabView: View {
    @Environment(\.scenePhase) private var scenePhase

    @State private var selectedTab = Tab.today
    @State private var editorPresentation: EditorPresentation?
    @State private var capturePresentation: CapturePresentation?
    @State private var todayModel: TodayViewModel
    @State private var historyModel: HistoryViewModel
    @State private var trendsModel: TrendsViewModel

    private let mealStore: MealStore
    private let recipeStore: RecipeStore
    private let analysisQueue: PendingAnalysisQueue
    private let captureSource: CaptureSource
    private let retryCoordinator: AnalysisRetryCoordinator


    init(dependencies: AppDependencies, fallbackTarget: DailyTarget?) {
        let store = MealStore(database: dependencies.database)
        mealStore = store
        recipeStore = RecipeStore(database: dependencies.database)
        captureSource = dependencies.captureSource
        let queue = PendingAnalysisQueue(
            database: dependencies.database,
            analyzer: dependencies.analyzer,
            imageDirectory: dependencies.mealImageDirectory
        )
        analysisQueue = queue
        retryCoordinator = AnalysisRetryCoordinator(queue: queue)
        _todayModel = State(initialValue: TodayViewModel(
            mealStore: store,
            fallbackTarget: fallbackTarget
        ))
        _historyModel = State(initialValue: HistoryViewModel(mealStore: store))
        _trendsModel = State(initialValue: TrendsViewModel(
            targetStore: TargetStore(database: dependencies.database)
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
                            queueDidChange: { retryCoordinator.queueDidChange() }
                        ))
                    },
                    editMeal: { editorPresentation = EditorPresentation(meal: $0) }
                )
            }
            .toolbarBackground(AppPalette.paper, for: .tabBar)
            .toolbarBackground(.visible, for: .tabBar)
            .toolbarColorScheme(.light, for: .tabBar)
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
            .toolbarColorScheme(.light, for: .tabBar)
            .tag(Tab.history)
            .tabItem { Label("History", systemImage: "clock.arrow.circlepath") }

            NavigationStack {
                TrendsView(model: trendsModel)
            }
            .toolbarBackground(AppPalette.paper, for: .tabBar)
            .toolbarBackground(.visible, for: .tabBar)
            .toolbarColorScheme(.light, for: .tabBar)
            .tag(Tab.trends)
            .tabItem { Label("Trends", systemImage: "chart.xyaxis.line") }
        }
        .tint(AppPalette.terracotta)
        .sheet(item: $editorPresentation) { presentation in
            NavigationStack {
                ManualMealEditor(
                    model: MealEditorViewModel(
                        mealStore: mealStore,
                        meal: presentation.meal,
                        localDay: todayModel.localDay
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
                    localDay: todayModel.localDay,
                    captureSource: captureSource,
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
                queueDidChange: { retryCoordinator.queueDidChange() }
            )
            await model.load(requestID: requestID)
            capturePresentation = CapturePresentation(model: model)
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
