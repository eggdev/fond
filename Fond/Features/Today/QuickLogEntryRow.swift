import SwiftUI

/// One unresolved text quick log in Today's stable meal ledger.
///
/// The row owns no command state. It renders the meal/request-bound state from
/// `QuickLogViewModel`, and its actions await the injected bound commands.
struct QuickLogEntryRow: View {
    let entry: QuickLogLedgerEntry
    let commandState: QuickLogRowCommandState
    let commandErrorMessage: String?
    let onRetry: () async -> Void
    let onCancel: () async -> Void

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
            HStack(alignment: .top, spacing: FondMetrics.Space.step12) {
                statusIndicator
                    .frame(width: 28, height: 28)
                    .accessibilityHidden(true)

                VStack(alignment: .leading, spacing: FondMetrics.Space.step4) {
                    Text(entry.description)
                        .fondType(FondTypography.rowTitle())
                        .foregroundStyle(FondColor.textPrimary)
                        .fixedSize(horizontal: false, vertical: true)
                        .accessibilitySortPriority(4)

                    Text(entry.consumedAt.formatted(.dateTime.hour().minute()))
                        .fondType(FondTypography.metadata())
                        .foregroundStyle(FondColor.textTertiary)
                        .accessibilityLabel("Logged at \(entry.consumedAt.formatted(.dateTime.hour().minute()))")
                        .accessibilitySortPriority(3)

                    Text(statusTitle)
                        .fondType(FondTypography.rowTitle())
                        .foregroundStyle(statusColor)
                        .accessibilitySortPriority(2)

                    Text(statusDetail)
                        .fondType(FondTypography.metadata())
                        .foregroundStyle(FondColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                        .accessibilityAddTraits(.updatesFrequently)
                        .accessibilityIdentifier("quick-log-row-status-\(entry.mealID.uuidString)")
                        .accessibilitySortPriority(2)
                }
            }

            if let commandErrorMessage {
                Text(commandErrorMessage)
                    .fondType(FondTypography.metadata())
                    .foregroundStyle(FondColor.State.needsCare)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityAddTraits(.updatesFrequently)
                    .accessibilityIdentifier("quick-log-row-error-\(entry.mealID.uuidString)")
                    .accessibilitySortPriority(1.5)
            }

            if showsManualActions {
                actionsLayout {
                    retryButton
                    cancelButton
                }
            }
        }
        .padding(FondMetrics.Space.step16)
        .frame(maxWidth: .infinity, minHeight: FondMetrics.minimumTapTarget, alignment: .leading)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Quick log: \(entry.description)")
        .accessibilityValue(accessibilityStatus)
        .accessibilityIdentifier("quick-log-row-\(entry.mealID.uuidString)")
    }

    @ViewBuilder
    private var statusIndicator: some View {
        switch commandState {
        case .retrying, .cancelling:
            ProgressView()
                .tint(FondColor.brass)
        case .idle, .failed:
            switch entry.presentationState {
            case .analyzing:
                ProgressView()
                    .tint(FondColor.brass)
            case .automaticRetry:
                Image(systemName: "clock")
                    .foregroundStyle(FondColor.State.watch)
            case .manualRetryRequired:
                Image(systemName: "exclamationmark.circle")
                    .foregroundStyle(FondColor.State.needsCare)
            }
        }
    }

    private var statusTitle: String {
        switch commandState {
        case .retrying: return "Retrying"
        case .cancelling: return "Cancelling"
        case .failed(action: .retry): return "Retry failed"
        case .failed(action: .cancel): return "Cancel failed"
        case .idle:
            switch entry.presentationState {
            case .analyzing: return "Analyzing"
            case .automaticRetry: return "Retry scheduled"
            case .manualRetryRequired: return "Needs attention"
            }
        }
    }

    private var statusDetail: String {
        switch commandState {
        case .retrying:
            return "Fond is analyzing this saved meal again."
        case .cancelling:
            return "Removing this saved entry."
        case .failed, .idle:
            switch entry.presentationState {
            case .analyzing:
                return "Saved locally. Fond is estimating this meal."
            case .automaticRetry(let nextAttemptAt):
                let time = nextAttemptAt.formatted(.dateTime.hour().minute())
                return "Saved locally. Fond will retry at \(time)."
            case .manualRetryRequired:
                return "Fond couldn’t finish analysis. Retry when you’re ready or cancel this entry."
            }
        }
    }

    private var statusColor: Color {
        switch commandState {
        case .failed:
            return FondColor.State.needsCare
        case .retrying, .cancelling:
            return FondColor.brass
        case .idle:
            switch entry.presentationState {
            case .analyzing: return FondColor.brass
            case .automaticRetry: return FondColor.State.watch
            case .manualRetryRequired: return FondColor.State.needsCare
            }
        }
    }

    private var accessibilityStatus: String {
        if let commandErrorMessage {
            return "\(statusTitle). \(statusDetail) \(commandErrorMessage)"
        }
        return "\(statusTitle). \(statusDetail)"
    }

    private var showsManualActions: Bool {
        if case .manualRetryRequired = entry.presentationState { return true }
        return false
    }

    private var isCommandRunning: Bool {
        switch commandState {
        case .retrying, .cancelling: return true
        case .idle, .failed: return false
        }
    }

    private var actionsLayout: AnyLayout {
        if dynamicTypeSize.isAccessibilitySize {
            AnyLayout(VStackLayout(alignment: .leading, spacing: FondMetrics.Space.step8))
        } else {
            AnyLayout(HStackLayout(alignment: .center, spacing: FondMetrics.Space.step8))
        }
    }

    private var retryButton: some View {
        Button {
            Task { await onRetry() }
        } label: {
            HStack(spacing: FondMetrics.Space.step4) {
                if commandState == .retrying {
                    ProgressView()
                        .controlSize(.small)
                        .accessibilityHidden(true)
                }
                Text("Retry")
                    .fondType(FondTypography.actionLabel())
            }
            .frame(minWidth: FondMetrics.minimumTapTarget, minHeight: FondMetrics.minimumTapTarget)
            .padding(.horizontal, FondMetrics.Space.step12)
            .foregroundStyle(FondColor.canvas)
            .background(FondColor.brass)
            .clipShape(RoundedRectangle(cornerRadius: FondMetrics.Radius.chip, style: .continuous))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(isCommandRunning)
        .accessibilityLabel("Retry \(entry.description)")
        .accessibilityValue(retryAccessibilityValue)
        .accessibilityHint("Retries analysis for this saved meal")
        .accessibilityIdentifier("quick-log-row-retry-\(entry.mealID.uuidString)")
        .accessibilitySortPriority(1)
    }

    private var cancelButton: some View {
        Button {
            Task { await onCancel() }
        } label: {
            HStack(spacing: FondMetrics.Space.step4) {
                if commandState == .cancelling {
                    ProgressView()
                        .controlSize(.small)
                        .accessibilityHidden(true)
                }
                Text("Cancel")
                    .fondType(FondTypography.actionLabel())
            }
            .frame(minWidth: FondMetrics.minimumTapTarget, minHeight: FondMetrics.minimumTapTarget)
            .padding(.horizontal, FondMetrics.Space.step12)
            .foregroundStyle(FondColor.textPrimary)
            .background(FondColor.surface)
            .clipShape(RoundedRectangle(cornerRadius: FondMetrics.Radius.chip, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: FondMetrics.Radius.chip, style: .continuous)
                    .stroke(FondColor.borderStrong, lineWidth: 1)
                    .allowsHitTesting(false)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(isCommandRunning)
        .accessibilityLabel("Cancel \(entry.description)")
        .accessibilityValue(cancelAccessibilityValue)
        .accessibilityHint("Removes this unresolved saved meal")
        .accessibilityIdentifier("quick-log-row-cancel-\(entry.mealID.uuidString)")
        .accessibilitySortPriority(0)
    }

    private var retryAccessibilityValue: String {
        switch commandState {
        case .retrying: return "In progress"
        case .failed(action: .retry): return "Previous retry failed"
        case .idle, .cancelling, .failed(action: .cancel): return "Available"
        }
    }

    private var cancelAccessibilityValue: String {
        switch commandState {
        case .cancelling: return "In progress"
        case .failed(action: .cancel): return "Previous cancel failed"
        case .idle, .retrying, .failed(action: .retry): return "Available"
        }
    }
}
