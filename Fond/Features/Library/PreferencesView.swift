import SwiftUI
import UIKit

/// Preferences, reachable from Library. This is the content that used to live
/// behind the Settings gear, minus the goal pace, which now belongs to Plan.
///
/// It binds to the same `SettingsViewModel` as before — export, reset, the
/// typed-confirmation gate, and health availability are unchanged behaviour with
/// a new surface, and the accessibility identifiers are preserved so the
/// existing coverage still reaches them.
struct PreferencesView: View {
    @Bindable var model: SettingsViewModel
    @State private var showsResetConfirmation = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: FondMetrics.Space.section) {
                unitsSection
                nutritionSection
                privacySection
                exportSection
                resetSection

                if let errorMessage = model.errorMessage {
                    Text(errorMessage)
                        .fondType(FondTypography.metadata())
                        .foregroundStyle(FondColor.State.needsCare)
                        .fixedSize(horizontal: false, vertical: true)
                        .accessibilityLabel("Error: \(errorMessage)")
                        .accessibilityIdentifier("settings-error")
                }
            }
            .padding(.horizontal, FondMetrics.Space.gutter)
            .padding(.vertical, FondMetrics.Space.step16)
        }
        .background(FondColor.canvas.ignoresSafeArea())
        .navigationTitle("Preferences")
        .navigationBarTitleDisplayMode(.inline)
        .task { try? model.load() }
        .sheet(isPresented: $model.isShareSheetPresented) {
            ShareSheet(urls: model.shareURLs)
                .ignoresSafeArea()
                .accessibilityIdentifier("settings-share-sheet")
        }
        .sheet(isPresented: $showsResetConfirmation) {
            resetConfirmation
        }
    }

    // MARK: - Units

    private var unitsSection: some View {
        section("Units", caption: "Applies everywhere weights are shown.") {
            Picker("Units", selection: unitsBinding) {
                Text("Pounds").tag(DisplayUnits.imperial)
                Text("Kilograms").tag(DisplayUnits.metric)
            }
            .pickerStyle(.segmented)
            .frame(minHeight: FondMetrics.minimumTapTarget)
            .padding(.horizontal, FondMetrics.Space.step16)
            .accessibilityIdentifier("settings-units")
        }
    }

    private var unitsBinding: Binding<DisplayUnits> {
        Binding(
            get: { model.displayUnits },
            set: { try? model.setDisplayUnits($0) }
        )
    }

    // MARK: - Nutrition

    private var nutritionSection: some View {
        section("Nutrition goals", caption: "Fond centres protein on your preferred weight.") {
            NavigationLink {
                NutritionGoalsSettingsView(model: model)
            } label: {
                HStack {
                    Text("Weight & protein range")
                        .fondType(FondTypography.rowTitle())
                        .foregroundStyle(FondColor.textPrimary)
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.right")
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(FondColor.textTertiary)
                }
                .padding(.horizontal, FondMetrics.Space.step16)
                .frame(minHeight: FondMetrics.minimumTapTarget)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("settings-nutrition-goals")
        }
    }

    // MARK: - Privacy

    private var privacySection: some View {
        section("Photos", caption: "Meal photos never leave this iPhone.") {
            Picker("Confirmed meal photo policy", selection: imagePolicyBinding) {
                ForEach(ImageRetentionPolicy.allCases, id: \.self) { policy in
                    Text(policy.title).tag(policy)
                }
            }
            .pickerStyle(.segmented)
            .labelsHidden()
            .frame(minHeight: FondMetrics.minimumTapTarget)
            .padding(.horizontal, FondMetrics.Space.step16)
            .accessibilityLabel("Confirmed meal photo policy")
            .accessibilityIdentifier("settings-image-policy")
        }
    }

    private var imagePolicyBinding: Binding<ImageRetentionPolicy> {
        Binding(
            get: { model.imageRetentionPolicy },
            set: { try? model.setImageRetentionPolicy($0) }
        )
    }

    // MARK: - Export

    private var exportSection: some View {
        section(
            "Export",
            caption: "Stable UTF-8 records and canonical units. Photos and queue internals are excluded."
        ) {
            VStack(spacing: FondMetrics.Space.step12) {
                ForEach(SettingsExportFormat.allCases) { format in
                    Button(format.title) {
                        Task { await model.export(format) }
                    }
                    .outlinedActionStyle()
                    .disabled(model.isExporting)
                    .accessibilityHint("Prepares a private \(format.title) export and opens the system share sheet")
                    .accessibilityIdentifier("settings-export-\(format.rawValue)")
                }
            }
            .padding(.horizontal, FondMetrics.Space.step16)
        }
    }

    // MARK: - Reset

    private var resetSection: some View {
        section("Reset", caption: "Removes every Fond record on this iPhone. Health data is untouched.") {
            Button("Delete local data") {
                showsResetConfirmation = true
            }
            .outlinedActionStyle()
            .padding(.horizontal, FondMetrics.Space.step16)
            .accessibilityHint("Opens irreversible reset confirmation")
            .accessibilityIdentifier("settings-reset")
        }
    }

    private var resetConfirmation: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: FondMetrics.Space.step16) {
                Text("This cannot be undone.")
                    .fondType(FondTypography.title(size: 20))
                    .foregroundStyle(FondColor.textPrimary)
                Text("Type DELETE to remove every meal, target, and imported observation Fond keeps on this iPhone.")
                    .fondType(FondTypography.body())
                    .foregroundStyle(FondColor.textBodyWarm)
                    .fixedSize(horizontal: false, vertical: true)

                TextField("DELETE", text: $model.resetConfirmation)
                    .fondType(FondTypography.value())
                    .foregroundStyle(FondColor.textPrimary)
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
                    .padding(FondMetrics.Space.step12)
                    .background(FondColor.surface)
                    .clipShape(RoundedRectangle(cornerRadius: FondMetrics.Radius.chip, style: .continuous))
                    .overlay {
                        RoundedRectangle(cornerRadius: FondMetrics.Radius.chip, style: .continuous)
                            .stroke(FondColor.borderStrong, lineWidth: 1)
                    }
                    .accessibilityLabel("Type DELETE to confirm reset")
                    .accessibilityIdentifier("settings-reset-confirmation")

                Button("Permanently delete local data") {
                    Task {
                        await model.resetAllLocalData()
                        showsResetConfirmation = false
                    }
                }
                .primaryActionStyle()
                .disabled(!model.canReset)
                .accessibilityHint(model.canReset
                    ? "Deletes all Fond-owned local data"
                    : "Type DELETE exactly to enable")
                .accessibilityIdentifier("settings-reset-delete")

                // A destructive confirmation must always offer a way out that
                // does not depend on the sheet's drag affordance.
                Button("Cancel") {
                    model.resetConfirmation = ""
                    showsResetConfirmation = false
                }
                .outlinedActionStyle()
                .accessibilityIdentifier("settings-reset-cancel")
            }
            .padding(FondMetrics.Space.gutter)
        }
        .background(FondColor.canvas.ignoresSafeArea())
        .presentationBackground(FondColor.canvas)
    }

    // MARK: - Layout

    private func section(
        _ title: String,
        caption: String,
        @ViewBuilder content: () -> some View
    ) -> some View {
        // Materialised before the card builds: `FondCard` stores its content
        // closure, so passing this non-escaping parameter through would escape it.
        let inner = content()

        return VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
            MicroLabel(title)
            Text(caption)
                .fondType(FondTypography.metadata())
                .foregroundStyle(FondColor.textTertiary)
                .fixedSize(horizontal: false, vertical: true)
            FondCard(padding: FondMetrics.Space.step16) {
                inner.padding(.horizontal, -FondMetrics.Space.step16)
            }
        }
    }
}
