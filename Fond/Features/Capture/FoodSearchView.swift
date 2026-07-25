import SwiftUI

/// Find a food by name, then choose how much of it.
///
/// This is the only way into the app for a food the user names themselves. It
/// deliberately offers no way to enter nutrition: a food Fond cannot find is a
/// food to photograph, not one to type numbers for.
struct FoodSearchView: View {
    let chapter: String
    let confirmVerb: String
    let remainingBefore: Double?
    let initialAmount: Double?
    let initialUnit: String?
    let replacingItemID: UUID?
    let onConfirm: (MealItem) -> Void
    let onUnavailable: (() -> Void)?
    /// Offered when nothing matches. Present only where an estimate can replace
    /// something — correcting an existing ingredient — not when adding a food
    /// from scratch, where a guessed row has no context to sit in.
    let onEstimate: ((String) async -> Void)?

    @Environment(\.dismiss) private var dismiss
    @FocusState private var isQueryFocused: Bool
    @State private var selected: FoodCandidate?
    @State private var model: FoodSearchViewModel

    /// Takes the search dependency rather than a prebuilt view model.
    ///
    /// Callers present this from a sheet closure that re-runs on every parent
    /// render; handing it a freshly constructed view model each time churned
    /// this view's identity and discarded the selection the moment a row set
    /// it. Building the model here ties it to the view's own lifetime.
    init(
        search: any FoodSearching,
        chapter: String = "FIND A FOOD",
        confirmVerb: String = "Log",
        remainingBefore: Double? = nil,
        initialAmount: Double? = nil,
        initialUnit: String? = nil,
        replacingItemID: UUID? = nil,
        onConfirm: @escaping (MealItem) -> Void,
        onUnavailable: (() -> Void)? = nil,
        onEstimate: ((String) async -> Void)? = nil
    ) {
        self.chapter = chapter
        self.confirmVerb = confirmVerb
        self.remainingBefore = remainingBefore
        self.initialAmount = initialAmount
        self.initialUnit = initialUnit
        self.replacingItemID = replacingItemID
        self.onConfirm = onConfirm
        self.onUnavailable = onUnavailable
        self.onEstimate = onEstimate
        _model = State(initialValue: FoodSearchViewModel(search: search))
    }

    var body: some View {
        // The portion step replaces the search in place rather than being
        // pushed or presented. This screen is itself already inside a sheet,
        // and a second presentation from within one does not reliably appear;
        // swapping the content is deterministic and reads identically.
        if let candidate = selected {
            PortionSheet(
                candidate: candidate,
                chapter: chapter,
                confirmVerb: confirmVerb,
                remainingBefore: remainingBefore,
                initialAmount: initialAmount,
                initialUnit: initialUnit,
                replacingItemID: replacingItemID,
                onBack: { selected = nil },
                onConfirm: onConfirm
            )
        } else {
            searchScreen
        }
    }

    private var searchScreen: some View {
        FondScaffold(chapter: chapter) {
            VStack(alignment: .leading, spacing: FondMetrics.Space.section) {
                searchField
                results
            }
        } action: {
            Button("Search") { submit() }
                .primaryActionStyle()
                .disabled(!model.canSearch)
                .accessibilityIdentifier("food-search-submit")
        }
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") { dismiss() }
                    .accessibilityIdentifier("food-search-cancel")
            }
        }
        .task {
            // A dedicated find-a-food screen is opened on purpose, so it takes
            // the keyboard immediately. This is the opposite of the log sheet,
            // where the design is explicit that browsing recents must not
            // raise it. Deferred a beat so focus lands after the presentation
            // animation rather than being dropped by it.
            try? await Task.sleep(for: .milliseconds(250))
            isQueryFocused = true
        }
    }

    private var searchField: some View {
        HStack(spacing: FondMetrics.Space.step8) {
            Image(systemName: "magnifyingglass")
                .foregroundStyle(FondColor.textTertiary)
                .accessibilityHidden(true)
            TextField(
                "Search foods",
                text: $model.query,
                prompt: Text("e.g. chicken thigh").foregroundStyle(FondColor.textSecondary)
            )
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            .submitLabel(.search)
            .focused($isQueryFocused)
            .foregroundStyle(FondColor.textPrimary)
            .onSubmit(submit)
            .accessibilityIdentifier("food-search-query")
        }
        .padding(FondMetrics.Space.step12)
        .background(FondColor.surface)
        .clipShape(Capsule())
        .overlay {
            Capsule()
                .stroke(FondColor.hairline, lineWidth: 1)
                .allowsHitTesting(false)
        }
        .contentShape(Capsule())
        .onTapGesture { isQueryFocused = true }
    }

    private func submit() {
        // Drop the keyboard so results are not hunted for behind it, and so the
        // first tap on a row selects a food rather than being spent dismissing.
        isQueryFocused = false
        Task { await model.submit() }
    }

    @ViewBuilder
    private var results: some View {
        if model.isSearching {
            HStack(spacing: FondMetrics.Space.step8) {
                ProgressView()
                Text("Searching the food catalogue\u{2026}")
                    .fondType(FondTypography.body())
                    .foregroundStyle(FondColor.textSecondary)
            }
            .accessibilityIdentifier("food-search-loading")
        } else if let message = model.errorMessage {
            VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
                Text(message)
                    .fondType(FondTypography.body())
                    .foregroundStyle(FondColor.State.needsCare)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityLabel("Error: \(message)")
                    .accessibilityIdentifier("food-search-error")
                HStack(spacing: FondMetrics.Space.step12) {
                    if model.canRetry {
                        Button("Try again") { Task { await model.submit() } }
                            .outlinedActionStyle()
                            .accessibilityIdentifier("food-search-retry")
                    }
                    if let onUnavailable {
                        Button("Photograph the label") {
                            dismiss()
                            onUnavailable()
                        }
                        .outlinedActionStyle()
                        .accessibilityIdentifier("food-search-photograph")
                    }
                }
            }
        } else if model.isEmptyResult {
            VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
                Text(
                    onEstimate == nil
                        ? "No match in the food catalogue. Try a plainer name, or photograph the nutrition label."
                        : "No match in the food catalogue. Fond can estimate it instead, or try a plainer name."
                )
                .fondType(FondTypography.body())
                .foregroundStyle(FondColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("food-search-empty")

                // A food no catalogue carries — a homemade dish, a restaurant
                // plate — still has to be loggable. An estimate is worse than a
                // catalogue row, and says so in its provenance, but it beats a
                // dead end.
                if let onEstimate {
                    Button("Estimate \u{201C}\(model.trimmedQuery)\u{201D} instead") {
                        Task { await onEstimate(model.trimmedQuery) }
                    }
                    .outlinedActionStyle()
                    .accessibilityIdentifier("food-search-estimate")
                }
            }
        } else if !model.candidates.isEmpty {
            VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
                SectionHeader("Matches", metadata: "\(model.candidates.count) FOUND")
                FondCard(padding: 0) {
                    VStack(spacing: 0) {
                        ForEach(Array(model.candidates.enumerated()), id: \.element.externalFoodID) { index, candidate in
                            Button {
                                selected = candidate
                            } label: {
                                candidateRow(candidate)
                            }
                            .buttonStyle(.plain)
                            .accessibilityIdentifier("food-search-result-\(index)")
                            if index < model.candidates.count - 1 {
                                FondDivider()
                            }
                        }
                    }
                }
            }
        }
    }

    private func candidateRow(_ candidate: FoodCandidate) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: FondMetrics.Space.step12) {
            VStack(alignment: .leading, spacing: 3) {
                Text(candidate.name)
                    .fondType(FondTypography.rowTitle())
                    .foregroundStyle(FondColor.textPrimary)
                    .multilineTextAlignment(.leading)
                Text("\(candidate.servingDescription) \u{00B7} \(candidate.provider.displayName)")
                    .fondType(FondTypography.metadata())
                    .foregroundStyle(FondColor.textTertiary)
                    .multilineTextAlignment(.leading)
            }
            Spacer(minLength: FondMetrics.Space.step8)
            CalorieValueText(kilocalories: candidate.calories)
        }
        .padding(FondMetrics.Space.step16)
        .frame(minHeight: FondMetrics.minimumTapTarget)
        .contentShape(Rectangle())
    }
}

extension FoodCandidate: Identifiable {
    var id: String { "\(provider.rawValue)-\(externalFoodID)" }
}
