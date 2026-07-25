import SwiftUI

/// The sheet the log pill opens: one entry point into every way Fond can record
/// a meal.
///
/// The four modes map onto capabilities that already exist rather than the
/// design's food catalogue, which has no model behind it yet. Saved meals stand
/// in for the recents list, and a tap on one logs it outright.
struct LogSheet: View {
    let savedMeals: [Recipe]
    let likelyOccasion: MealOccasion
    let onPhoto: () -> Void
    let onScan: () -> Void
    let onSearch: () -> Void
    let onLogSaved: (Recipe) -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var query = ""

    private var results: [Recipe] {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return savedMeals }
        return savedMeals.filter {
            $0.name.range(of: trimmed, options: [.caseInsensitive, .diacriticInsensitive]) != nil
        }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: FondMetrics.Space.gutter) {
                header
                searchField
                modes
                recents
            }
            .padding(.horizontal, 14)
            .padding(.top, 14)
            .padding(.bottom, FondMetrics.Space.step32)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(FondColor.canvas.ignoresSafeArea())
        .presentationDragIndicator(.visible)
        .presentationBackground(FondColor.canvas)
        .accessibilityIdentifier("log-sheet")
    }

    private var header: some View {
        HStack(alignment: .firstTextBaseline) {
            Text("Log")
                .fondType(FondTypography.title(size: 20))
                .foregroundStyle(FondColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Spacer(minLength: FondMetrics.Space.step8)
            Button("Close") { dismiss() }
                .fondType(FondTypography.actionLabel())
                .foregroundStyle(FondColor.brass)
                .frame(minHeight: FondMetrics.minimumTapTarget)
                .accessibilityIdentifier("log-sheet-close")
        }
    }

    /// Deliberately not focused on appear. The sheet opens onto recents, and
    /// raising the keyboard would hide them behind a search nobody asked for.
    private var searchField: some View {
        HStack(spacing: FondMetrics.Space.step8) {
            Image(systemName: "magnifyingglass")
                .foregroundStyle(FondColor.textTertiary)
                .accessibilityHidden(true)
            TextField(
                "Search saved meals",
                text: $query,
                prompt: Text("Search \(savedMeals.count) saved meals")
                    .foregroundStyle(FondColor.textTertiary)
            )
            .fondType(FondTypography.body())
            .foregroundStyle(FondColor.textPrimary)
            .autocorrectionDisabled()
            .accessibilityIdentifier("log-sheet-search")
        }
        .padding(.horizontal, FondMetrics.Space.step16)
        .frame(minHeight: FondMetrics.minimumTapTarget)
        .background(FondColor.surface)
        .clipShape(Capsule())
        .overlay { Capsule().stroke(FondColor.hairline, lineWidth: 1).allowsHitTesting(false) }
    }

    private var modes: some View {
        HStack(spacing: FondMetrics.Space.step8) {
            modeButton("Recents", systemImage: "clock", isActive: true) {}
            modeButton("Scan", systemImage: "barcode.viewfinder", isActive: false, action: onScan)
                .accessibilityIdentifier("log-mode-scan")
            modeButton("Search", systemImage: "magnifyingglass", isActive: false, action: onSearch)
                .accessibilityIdentifier("log-mode-search")
            // Photo opens the analysis flow, which offers both a photo and a
            // written description. The label and identifier are the ones the
            // capture journey has always used.
            modeButton("Photo", systemImage: "camera", isActive: false, action: onPhoto)
                .accessibilityLabel("Analyze a meal")
                .accessibilityIdentifier("capture-photo-meal")
        }
    }

    private func modeButton(
        _ title: String,
        systemImage: String,
        isActive: Bool,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            VStack(spacing: 4) {
                Image(systemName: systemImage)
                    .font(.system(size: 15, weight: .medium))
                Text(title)
                    .fondType(FondTypography.metadata(size: 12.5))
            }
            .foregroundStyle(isActive ? FondColor.canvas : FondColor.textSecondary)
            .frame(maxWidth: .infinity)
            .frame(minHeight: FondMetrics.minimumTapTarget + 8)
            .background(isActive ? FondColor.brass : FondColor.surface)
            .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .stroke(isActive ? .clear : FondColor.hairline, lineWidth: 1)
            }
        }
        .buttonStyle(.plain)
    }

    private var recents: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
            HStack(alignment: .firstTextBaseline) {
                MicroLabel("Likely now — \(likelyOccasion.rawValue)")
                Spacer(minLength: FondMetrics.Space.step8)
                Text("tap to log")
                    .fondType(FondTypography.metadata(size: 12))
                    .foregroundStyle(FondColor.textTertiary)
            }

            if results.isEmpty {
                Text(savedMeals.isEmpty
                    ? "Meals you save while logging will show up here for one-tap logging."
                    : "No saved meal matches that search.")
                    .fondType(FondTypography.body())
                    .foregroundStyle(FondColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("log-sheet-recents-empty")
            } else {
                ForEach(results) { recipe in
                    recentRow(recipe)
                }
            }
        }
    }

    private func recentRow(_ recipe: Recipe) -> some View {
        Button {
            onLogSaved(recipe)
            dismiss()
        } label: {
            HStack(spacing: FondMetrics.Space.step12) {
                SlotBadge(occasion: likelyOccasion, size: 34)
                VStack(alignment: .leading, spacing: 2) {
                    Text(recipe.name)
                        .fondType(FondTypography.rowTitle())
                        .foregroundStyle(FondColor.textPrimary)
                    Text("\(recipe.items.count) item\(recipe.items.count == 1 ? "" : "s")")
                        .fondType(FondTypography.metadata())
                        .foregroundStyle(FondColor.textTertiary)
                }
                Spacer(minLength: 0)
                Text("\(total(recipe).rounded().formatted(.number.precision(.fractionLength(0)))) kcal")
                    .fondType(FondTypography.value(size: 15.5))
                    .foregroundStyle(FondColor.textPrimary)
            }
            .padding(.horizontal, 15)
            .padding(.vertical, 13)
            .frame(minHeight: FondMetrics.minimumTapTarget)
            .background(FondColor.surface)
            .clipShape(RoundedRectangle(cornerRadius: FondMetrics.Radius.row, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: FondMetrics.Radius.row, style: .continuous)
                    .stroke(FondColor.hairline, lineWidth: 1)
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Log \(recipe.name)")
        .accessibilityIdentifier("log-recent-\(recipe.id.uuidString)")
    }

    private func total(_ recipe: Recipe) -> Double {
        recipe.items.reduce(0) { $0 + $1.calories }
    }
}
