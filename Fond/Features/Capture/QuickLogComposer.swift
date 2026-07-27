import SwiftUI

/// A reusable, shell-positioned entry point for durable text quick logs.
///
/// Focus belongs to the shell so conditionally presented chrome can preserve one
/// logical field. This view never requests focus on its own.
struct QuickLogComposer: View {
    @Bindable var model: QuickLogViewModel
    let isFieldFocused: FocusState<Bool>.Binding
    let onPhoto: () -> Void
    let onScan: () -> Void
    let onNutritionLabel: () -> Void
    let onSearch: () -> Void
    let onShowTabs: () -> Void

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step8) {
            controlsLayout {
                alternateToolsMenu
                descriptionField
                sendButton
            }

            if model.sendError == .durableAcceptanceFailed {
                Text("Couldn’t save this meal locally. Your draft is still here.")
                    .fondType(FondTypography.metadata())
                    .foregroundStyle(FondColor.State.needsCare)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityAddTraits(.updatesFrequently)
                    .accessibilityIdentifier("quick-log-send-error")
            }
        }
        .padding(FondMetrics.Space.step12)
        .background(FondColor.raised)
        .clipShape(RoundedRectangle(cornerRadius: FondMetrics.Radius.card, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: FondMetrics.Radius.card, style: .continuous)
                .stroke(FondColor.borderRaised, lineWidth: 1)
                .allowsHitTesting(false)
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Quick log")
        .accessibilityIdentifier("quick-log-composer")
        .accessibilityAction(named: Text("Show Tabs"), onShowTabs)
        .onKeyPress(.escape) {
            onShowTabs()
            return .handled
        }
    }

    /// AnyLayout keeps the controls' identities and traversal order intact while
    /// accessibility sizes flow the horizontal composer into a vertical stack.
    private var controlsLayout: AnyLayout {
        if dynamicTypeSize.isAccessibilitySize {
            AnyLayout(VStackLayout(alignment: .leading, spacing: FondMetrics.Space.step8))
        } else {
            AnyLayout(HStackLayout(alignment: .center, spacing: FondMetrics.Space.step8))
        }
    }

    private var alternateToolsMenu: some View {
        Menu {
            Button(action: onPhoto) {
                Label("Photo", systemImage: "camera")
            }
            .accessibilityLabel("Photo")
            .accessibilityHint("Opens photo meal capture")
            .accessibilityIdentifier("quick-log-menu-photo")

            Button(action: onScan) {
                Label("Scan", systemImage: "barcode.viewfinder")
            }
            .accessibilityLabel("Scan")
            .accessibilityHint("Opens the barcode scanner")
            .accessibilityIdentifier("quick-log-menu-scan")

            Button(action: onNutritionLabel) {
                Label("Nutrition Label", systemImage: "text.viewfinder")
            }
            .accessibilityLabel("Nutrition Label")
            .accessibilityHint("Opens nutrition label capture")
            .accessibilityIdentifier("quick-log-menu-nutrition-label")

            Button(action: onSearch) {
                Label("Search", systemImage: "magnifyingglass")
            }
            .accessibilityLabel("Search")
            .accessibilityHint("Opens food search")
            .accessibilityIdentifier("quick-log-menu-search")
        } label: {
            Image(systemName: "plus")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(FondColor.brass)
                .frame(
                    minWidth: FondMetrics.minimumTapTarget,
                    minHeight: FondMetrics.minimumTapTarget
                )
                .background(FondColor.surface)
                .clipShape(RoundedRectangle(cornerRadius: FondMetrics.Radius.chip, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: FondMetrics.Radius.chip, style: .continuous)
                        .stroke(FondColor.borderStrong, lineWidth: 1)
                        .allowsHitTesting(false)
                }
        }
        .accessibilityLabel("More ways to log")
        .accessibilityHint("Choose Photo, Scan, Nutrition Label, or Search")
        .accessibilitySortPriority(3)
        .accessibilityIdentifier("quick-log-menu")
    }

    private var descriptionField: some View {
        TextField("What did you eat?", text: $model.draft, axis: .vertical)
            .lineLimit(1...5)
            .submitLabel(.send)
            .textInputAutocapitalization(.sentences)
            .autocorrectionDisabled(false)
            .fondType(FondTypography.body())
            .foregroundStyle(FondColor.textPrimary)
            .tint(FondColor.brass)
            .padding(.horizontal, FondMetrics.Space.step12)
            .padding(.vertical, FondMetrics.Space.step8)
            .frame(maxWidth: .infinity, minHeight: FondMetrics.minimumTapTarget, alignment: .leading)
            .background(FondColor.surface)
            .clipShape(RoundedRectangle(cornerRadius: FondMetrics.Radius.row, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: FondMetrics.Radius.row, style: .continuous)
                    .stroke(FondColor.border, lineWidth: 1)
                    .allowsHitTesting(false)
            }
            .focused(isFieldFocused)
            .toolbar {
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("Done") {
                        isFieldFocused.wrappedValue = false
                    }
                    .accessibilityIdentifier("quick-log-keyboard-done")
                }
            }
            .onSubmit(submit)
            .accessibilityLabel("What did you eat?")
            .accessibilityHint("Describe a meal to save and analyze")
            .accessibilitySortPriority(2)
            .accessibilityIdentifier("quick-log-field")
            .layoutPriority(1)
    }

    private var sendButton: some View {
        Button(action: submit) {
            HStack(spacing: FondMetrics.Space.step4) {
                if model.isSending {
                    ProgressView()
                        .controlSize(.small)
                        .accessibilityHidden(true)
                }
                Text("Send")
                    .fondType(FondTypography.actionLabel())
            }
            .frame(minWidth: FondMetrics.minimumTapTarget, minHeight: FondMetrics.minimumTapTarget)
            .padding(.horizontal, FondMetrics.Space.step12)
            .foregroundStyle(model.canSend ? FondColor.canvas : FondColor.textTertiary)
            .background(model.canSend ? FondColor.brass : FondColor.hairline)
            .clipShape(RoundedRectangle(cornerRadius: FondMetrics.Radius.chip, style: .continuous))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!model.canSend)
        .keyboardShortcut(.return, modifiers: .command)
        .accessibilityLabel(model.isSending ? "Sending meal" : "Send meal")
        .accessibilityHint(sendAccessibilityHint)
        .accessibilitySortPriority(1)
        .accessibilityIdentifier("quick-log-send")
    }

    private var sendAccessibilityHint: String {
        if model.isSending { return "Saving the meal locally" }
        switch model.validationError {
        case .empty?: return "Enter a meal description first"
        case .tooLong?: return "Shorten the meal description first"
        case nil: return "Saves this meal locally and starts analysis"
        }
    }

    private func submit() {
        guard model.canSend else { return }
        Task { await model.send() }
    }
}
