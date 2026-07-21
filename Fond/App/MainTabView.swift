import SwiftUI

struct MainTabView: View {
    @State private var selectedTab = Tab.today
    @State private var editorPresentation: EditorPresentation?
    @State private var todayModel: TodayViewModel
    @State private var historyModel: HistoryViewModel
    @State private var trendsModel: TrendsViewModel

    private let mealStore: MealStore

    init(database: AppDatabase, fallbackTarget: DailyTarget?) {
        let store = MealStore(database: database)
        mealStore = store
        _todayModel = State(initialValue: TodayViewModel(
            mealStore: store,
            fallbackTarget: fallbackTarget
        ))
        _historyModel = State(initialValue: HistoryViewModel(mealStore: store))
        _trendsModel = State(initialValue: TrendsViewModel(
            targetStore: TargetStore(database: database)
        ))
    }

    var body: some View {
        TabView(selection: $selectedTab) {
            NavigationStack {
                TodayView(
                    model: todayModel,
                    addMeal: { editorPresentation = EditorPresentation(meal: nil) },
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
}
