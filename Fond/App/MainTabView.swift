import SwiftUI

struct MainTabView: View {
    @State private var selectedTab = Tab.today
    @State private var editorPresentation: EditorPresentation?
    @State private var todayModel: TodayViewModel
    @State private var historyModel: HistoryViewModel

    private let mealStore: MealStore

    init(database: AppDatabase, fallbackTarget: DailyTarget?) {
        let store = MealStore(database: database)
        mealStore = store
        _todayModel = State(initialValue: TodayViewModel(
            mealStore: store,
            fallbackTarget: fallbackTarget
        ))
        _historyModel = State(initialValue: HistoryViewModel(mealStore: store))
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
                TrendsEmptyView()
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

private struct TrendsEmptyView: View {
    var body: some View {
        ZStack {
            AppPalette.paper.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 26) {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("TRENDS · THE LONG VIEW")
                            .font(.caption.weight(.semibold))
                            .tracking(1.35)
                            .foregroundStyle(AppPalette.moss)
                        Text("A pattern needs a little time.")
                            .editorialTitle()
                            .accessibilityAddTraits(.isHeader)
                    }

                    Rectangle()
                        .fill(AppPalette.terracotta)
                        .frame(width: 36, height: 3)
                        .accessibilityHidden(true)

                    VStack(alignment: .leading, spacing: 10) {
                        Text("Trends will appear after you have complete days to compare.")
                            .font(.title3.weight(.semibold))
                            .foregroundStyle(AppPalette.ink)
                        Text("For now, log meals honestly and mark days complete in History. Fond won’t manufacture a trend from partial records.")
                            .editorialBody()
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 24)
                .padding(.top, 22)
                .padding(.bottom, 36)
            }
        }
        .navigationTitle("Trends")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.paper, for: .navigationBar)
        .toolbarColorScheme(.light, for: .navigationBar)
    }
}
