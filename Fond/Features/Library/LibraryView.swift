import SwiftUI

/// The Library tab: what Fond has saved, plus the reference and preference
/// surfaces that used to live behind the Settings gear.
struct LibraryView: View {
    @Bindable var model: LibraryViewModel
    @Bindable var settings: SettingsViewModel

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: FondMetrics.Space.section) {
                Text("Library")
                    .fondType(FondTypography.title())
                    .foregroundStyle(FondColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)

                searchField
                contentShelves
                referenceSection

                if let errorMessage = model.errorMessage {
                    Text(errorMessage)
                        .fondType(FondTypography.metadata())
                        .foregroundStyle(FondColor.State.needsCare)
                        .accessibilityIdentifier("library-error")
                }
            }
            .padding(.horizontal, FondMetrics.Space.gutter)
            .padding(.top, FondMetrics.Space.step12)
            .padding(.bottom, FondMetrics.Space.tabBarClearance)
        }
        .background(FondColor.canvas.ignoresSafeArea())
        .scrollDismissesKeyboard(.interactively)
        .task {
            await model.load()
            try? settings.load()
        }
    }

    // MARK: - Search

    private var searchField: some View {
        HStack(spacing: FondMetrics.Space.step8) {
            Image(systemName: "magnifyingglass")
                .foregroundStyle(FondColor.textTertiary)
                .accessibilityHidden(true)
            TextField(
                "Search saved meals",
                text: $model.searchText,
                prompt: Text("Search saved meals").foregroundStyle(FondColor.textTertiary)
            )
            .fondType(FondTypography.body())
            .foregroundStyle(FondColor.textPrimary)
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            .accessibilityIdentifier("library-search")
        }
        .padding(.horizontal, FondMetrics.Space.step16)
        .frame(minHeight: FondMetrics.minimumTapTarget)
        .background(FondColor.surface)
        .clipShape(Capsule())
        .overlay { Capsule().stroke(FondColor.border, lineWidth: 1).allowsHitTesting(false) }
    }

    // MARK: - Shelves

    private var contentShelves: some View {
        FondCard(padding: 0) {
            VStack(spacing: 0) {
                NavigationLink {
                    SavedMealsView(model: model)
                } label: {
                    shelfRow(
                        title: "Saved meals",
                        detail: "\(model.savedMeals.count)",
                        isAvailable: true
                    )
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("library-saved-meals")

                ForEach(Self.unbuiltShelves, id: \.self) { title in
                    FondDivider()
                    shelfRow(title: title, detail: nil, isAvailable: false)
                        .accessibilityIdentifier("library-soon-\(title.lowercased().replacingOccurrences(of: " ", with: "-"))")
                }
            }
        }
    }

    private static let unbuiltShelves = ["Foods", "Recipes", "Kitchen inventory", "Workout library"]

    private func shelfRow(title: String, detail: String?, isAvailable: Bool) -> some View {
        HStack(spacing: FondMetrics.Space.step12) {
            Text(title)
                .fondType(FondTypography.rowTitle())
                .foregroundStyle(isAvailable ? FondColor.textPrimary : FondColor.textTertiary)
            Spacer(minLength: 0)
            if let detail {
                Text(detail)
                    .fondType(FondTypography.value())
                    .foregroundStyle(FondColor.textSecondary)
            }
            if isAvailable {
                Image(systemName: "chevron.right")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(FondColor.textTertiary)
                    .accessibilityHidden(true)
            } else {
                Chip("Soon", style: .muted)
            }
        }
        .padding(.horizontal, FondMetrics.Space.step16)
        .frame(minHeight: FondMetrics.minimumTapTarget)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

    // MARK: - Reference

    private var referenceSection: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
            MicroLabel("Reference")

            FondCard(padding: 0) {
                VStack(spacing: 0) {
                    StatRow(
                        label: "Body & health data",
                        value: model.latestWeightDescription ?? "No weigh-in yet"
                    )
                    .padding(.horizontal, FondMetrics.Space.step16)
                    .accessibilityIdentifier("library-body-data")

                    FondDivider()

                    StatRow(
                        label: "Integrations",
                        value: model.healthAvailabilityLabel,
                        valueColor: FondColor.State.optimal
                    )
                    .padding(.horizontal, FondMetrics.Space.step16)
                    .accessibilityIdentifier("settings-health-availability")

                    FondDivider()

                    NavigationLink {
                        PreferencesView(model: settings)
                    } label: {
                        shelfRow(title: "Preferences", detail: nil, isAvailable: true)
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("library-preferences")
                }
            }
        }
    }
}

/// The saved meals shelf, filtered by the library's search box.
struct SavedMealsView: View {
    @Bindable var model: LibraryViewModel

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: FondMetrics.Space.step16) {
                if model.filteredSavedMeals.isEmpty {
                    Text(
                        model.savedMeals.isEmpty
                            ? "Meals you save while logging will appear here."
                            : "No saved meal matches that search."
                    )
                    .fondType(FondTypography.body())
                    .foregroundStyle(FondColor.textSecondary)
                    .accessibilityIdentifier("saved-meals-empty")
                } else {
                    FondCard(padding: 0) {
                        VStack(spacing: 0) {
                            ForEach(Array(model.filteredSavedMeals.enumerated()), id: \.element.id) { index, recipe in
                                StatRow(
                                    label: recipe.name,
                                    value: "\(totalCalories(recipe).formatted(.number.precision(.fractionLength(0)))) kcal",
                                    detail: "\(recipe.items.count) item\(recipe.items.count == 1 ? "" : "s")"
                                )
                                .padding(.horizontal, FondMetrics.Space.step16)
                                .accessibilityIdentifier("saved-meal-\(recipe.id.uuidString)")
                                if index < model.filteredSavedMeals.count - 1 {
                                    FondDivider()
                                }
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, FondMetrics.Space.gutter)
            .padding(.vertical, FondMetrics.Space.step16)
        }
        .background(FondColor.canvas.ignoresSafeArea())
        .navigationTitle("Saved meals")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func totalCalories(_ recipe: Recipe) -> Double {
        recipe.items.reduce(0) { $0 + $1.calories }
    }
}
