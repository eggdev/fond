import SwiftUI
import UIKit

struct SettingsView: View {
    @Bindable var model: SettingsViewModel
    @Environment(\.dismiss) private var dismiss
    @State private var showsResetConfirmation = false

    var body: some View {
        NavigationStack {
            ScrollView {
                HStack(alignment: .top, spacing: 18) {
                    VStack(spacing: 8) {
                        Circle()
                            .fill(AppPalette.terracotta)
                            .frame(width: 8, height: 8)
                        Rectangle()
                            .fill(AppPalette.rule)
                            .frame(width: 1)
                            .frame(minHeight: 430)
                    }
                    .accessibilityHidden(true)

                    VStack(alignment: .leading, spacing: FondTheme.Spacing.section) {
                        Text("SETTINGS · YOUR DEVICE")
                            .font(.caption.weight(.semibold))
                            .tracking(1.4)
                            .foregroundStyle(AppPalette.moss)
                            .accessibilityAddTraits(.isHeader)
                VStack(alignment: .leading, spacing: 12) {
                    Text("Keep Fond yours.")
                        .editorialTitle()
                        .accessibilityAddTraits(.isHeader)
                    Text("Health stays in Apple Health. Fond stores its working record and meal photos privately on this iPhone.")
                        .editorialBody()
                }

                settingsSection("HEALTH", caption: "Fond reads Health data but never deletes it.") {
                    MetricRow(label: "Apple Health", value: model.healthAvailabilityLabel)
                        .accessibilityIdentifier("settings-health-availability")
                }

                settingsSection("GOAL", caption: "Changes apply to future guidance; saved target audits remain unchanged.") {
                    VStack(spacing: 0) {
                        Picker("Goal pace", selection: lossRateBinding) {
                            ForEach(OnboardingViewModel.lossRates, id: \.self) { rate in
                                Text("\(rate.formatted(.number.precision(.fractionLength(0...2)))) lb per week")
                                    .tag(rate)
                            }
                        }
                        .frame(minHeight: FondTheme.minimumTapTarget)
                        .accessibilityIdentifier("settings-goal-pace")

                        Divider().foregroundStyle(AppPalette.rule)

                        Picker("Units", selection: unitsBinding) {
                            Text("Imperial").tag(DisplayUnits.imperial)
                            Text("Metric").tag(DisplayUnits.metric)
                        }
                        .pickerStyle(.segmented)
                        .padding(.vertical, 10)
                        .accessibilityIdentifier("settings-units")

                        Divider().foregroundStyle(AppPalette.rule)

                        NavigationLink {
                            NutritionGoalsSettingsView(model: model)
                        } label: {
                            HStack {
                                Text("Weight & protein")
                                Spacer()
                                Text(proteinGoalSummary)
                                    .foregroundStyle(AppPalette.secondaryInk)
                            }
                            .frame(minHeight: FondTheme.minimumTapTarget)
                        }
                        .buttonStyle(.plain)
                        .accessibilityIdentifier("settings-nutrition-goals")
                    }
                }

                settingsSection("MEAL PHOTOS", caption: "Pending and failed analyses always keep their source photo so you can retry.") {
                    Picker("Confirmed meal photo policy", selection: imagePolicyBinding) {
                        ForEach(ImageRetentionPolicy.allCases, id: \.self) { policy in
                            Text(policy.title).tag(policy)
                        }
                    }
                    .pickerStyle(.inline)
                    .labelsHidden()
                    .accessibilityLabel("Confirmed meal photo policy")
                    .accessibilityIdentifier("settings-image-policy")
                }

                settingsSection("EXPORT", caption: "Exports contain stable UTF-8 records and canonical units. Meal image files and analysis queue internals are excluded.") {
                    ViewThatFits(in: .horizontal) {
                        HStack(spacing: 12) { exportButtons }
                        VStack(spacing: 12) { exportButtons }
                    }
                }

                settingsSection("RESET", caption: "This permanently removes Fond’s database, local meal photos, settings, and App Attest key. It never deletes Apple Health data.") {
                    Button("Reset all local data", role: .destructive) {
                        showsResetConfirmation = true
                    }
                    .font(.headline)
                    .foregroundStyle(AppPalette.error)
                    .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
                    .contentShape(Rectangle())
                    .buttonStyle(.plain)
                    .accessibilityHint("Opens irreversible reset confirmation")
                    .accessibilityIdentifier("settings-reset")
                }

                if let errorMessage = model.errorMessage {
                    Text(errorMessage)
                        .font(.footnote)
                        .foregroundStyle(AppPalette.error)
                        .fixedSize(horizontal: false, vertical: true)
                        .accessibilityLabel("Error: \(errorMessage)")
                        .accessibilityIdentifier("settings-error")
                }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(.horizontal, FondTheme.Spacing.page)
                .padding(.top, 26)
                .padding(.bottom, 48)
            }
            .scrollDismissesKeyboard(.interactively)
            .background(AppPalette.paper.ignoresSafeArea())
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                        .accessibilityIdentifier("settings-done")
                }
            }
        }
        .task { try? model.load() }
        .sheet(isPresented: $model.isShareSheetPresented) {
            ShareSheet(items: model.shareURLs)
                .ignoresSafeArea()
                .accessibilityIdentifier("settings-share-sheet")
        }
        .sheet(isPresented: $showsResetConfirmation) {
            resetConfirmation
                .presentationDetents([.medium, .large])
                .presentationBackground(AppPalette.paper)
        }
    }

    @ViewBuilder private var exportButtons: some View {
        ForEach(SettingsExportFormat.allCases) { format in
            Button {
                Task { await model.export(format) }
            } label: {
                Label("Export \(format.title)", systemImage: format == .json ? "doc.text" : "tablecells")
                    .frame(maxWidth: .infinity, minHeight: 48)
            }
            .buttonStyle(.bordered)
            .tint(AppPalette.moss)
            .disabled(model.isExporting)
            .accessibilityHint("Prepares a private \(format.title) export and opens the system share sheet")
            .accessibilityIdentifier("settings-export-\(format.rawValue)")
        }
    }

    private var resetConfirmation: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    Text("Erase Fond from this iPhone?")
                        .editorialTitle()
                        .accessibilityAddTraits(.isHeader)
                    Text("This cannot be undone. Type DELETE exactly to remove Fond’s database, app-owned photos, preferences, and security key. Apple Health data is untouched.")
                        .editorialBody()
                    TextField("Type DELETE", text: $model.resetConfirmation)
                        .textInputAutocapitalization(.characters)
                        .autocorrectionDisabled()
                        .font(.title3.monospaced().weight(.semibold))
                        .foregroundStyle(AppPalette.ink)
                        .padding(.vertical, 12)
                        .overlay(alignment: .bottom) {
                            Rectangle().fill(AppPalette.rule).frame(height: 1)
                        }
                        .accessibilityLabel("Type DELETE to confirm reset")
                        .accessibilityIdentifier("settings-reset-confirmation")
                    Button("Permanently delete local data", role: .destructive) {
                        Task {
                            await model.resetAllLocalData()
                            if model.errorMessage == nil { showsResetConfirmation = false }
                        }
                    }
                    .primaryActionStyle()
                    .disabled(!model.canReset)
                    .accessibilityHint(model.canReset ? "Deletes all Fond-owned local data" : "Type DELETE exactly to enable")
                    .accessibilityIdentifier("settings-reset-delete")
                }
                .padding(FondTheme.Spacing.page)
            }
            .scrollDismissesKeyboard(.interactively)
            .background(AppPalette.paper.ignoresSafeArea())
            .navigationTitle("Local reset")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        model.resetConfirmation = ""
                        showsResetConfirmation = false
                    }
                }
            }
        }
    }

    private func settingsSection<Content: View>(
        _ title: String,
        caption: String,
        @ViewBuilder content: @escaping () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(.caption.weight(.semibold))
                .tracking(1.2)
                .foregroundStyle(AppPalette.moss)
                .accessibilityAddTraits(.isHeader)
            EditorialCard { content() }
            Text(caption)
                .font(.footnote)
                .foregroundStyle(AppPalette.secondaryInk)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var proteinGoalSummary: String {
        guard let range = model.proteinTarget?.range else { return "Set a target range" }
        return "\(range.minimumGrams.formatted())–\(range.maximumGrams.formatted()) g"
    }

    private var lossRateBinding: Binding<Double> {
        Binding(get: { model.lossRatePoundsPerWeek }, set: { try? model.setLossRate($0) })
    }

    private var unitsBinding: Binding<DisplayUnits> {
        Binding(get: { model.displayUnits }, set: { try? model.setDisplayUnits($0) })
    }

    private var imagePolicyBinding: Binding<ImageRetentionPolicy> {
        Binding(get: { model.imageRetentionPolicy }, set: { try? model.setImageRetentionPolicy($0) })
    }
}

private struct ShareSheet: UIViewControllerRepresentable {
    let items: [URL]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }

    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}
