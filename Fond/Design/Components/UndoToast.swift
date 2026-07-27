import SwiftUI

/// What a just-logged entry needs to offer an undo.
struct UndoableEntry: Identifiable, Equatable, Sendable {
    let id: UUID
    let name: String
    let calories: Double
}

/// The transient confirmation that appears after logging, with a window to take
/// it back.
///
/// Auto-dismissal is the view's job rather than a timer the caller manages, so
/// the toast cannot outlive its own presentation.
struct UndoToast: View {
    let entry: UndoableEntry
    let isUndoInFlight: Bool
    let failure: UndoFailureState?
    let automaticallyDismisses: Bool
    let onUndo: () -> Void
    let onDismiss: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step4) {
            HStack(spacing: FondMetrics.Space.step12) {
                Text("Logged \(entry.name) · \(formattedCalories) kcal")
                    .fondType(FondTypography.body(size: 14))
                    .foregroundStyle(FondColor.textBodyWarm)
                    .fixedSize(horizontal: false, vertical: true)

                Spacer(minLength: 0)

                Button(isUndoInFlight ? "Undoing…" : "Undo", action: onUndo)
                    .fondType(FondTypography.actionLabel(size: 13.5))
                    .foregroundStyle(FondColor.brass)
                    .frame(minHeight: FondMetrics.minimumTapTarget)
                    .disabled(isUndoInFlight)
                    .accessibilityIdentifier("undo-log")

                Button(action: onDismiss) {
                    Image(systemName: "xmark")
                        .font(.system(size: 12, weight: .semibold))
                        .frame(
                            minWidth: FondMetrics.minimumTapTarget,
                            minHeight: FondMetrics.minimumTapTarget
                        )
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .foregroundStyle(FondColor.textBodyWarm)
                .disabled(isUndoInFlight)
                .accessibilityLabel("Dismiss")
                .accessibilityIdentifier("dismiss-undo")
            }

            if failure == .deletionFailed {
                Text("Couldn’t undo this meal. Try again.")
                    .fondType(FondTypography.metadata())
                    .foregroundStyle(FondColor.State.needsCare)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("undo-error")
            }
        }
        .padding(.horizontal, FondMetrics.Space.step16)
        .padding(.vertical, FondMetrics.Space.step8)
        .background(FondColor.hairline)
        .clipShape(RoundedRectangle(cornerRadius: FondMetrics.Radius.row, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: FondMetrics.Radius.row, style: .continuous)
                .stroke(FondColor.borderStrong, lineWidth: 1)
        }
        .fondShadow(.overlay)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("undo-toast")
        .task(id: timerIdentity) {
            guard automaticallyDismisses, !isUndoInFlight else { return }
            do {
                try await Task.sleep(for: .seconds(undoWindowDuration))
            } catch {
                return
            }
            guard !Task.isCancelled else { return }
            onDismiss()
        }
    }

    private var undoWindowDuration: TimeInterval {
        ProcessInfo.processInfo.arguments.contains("-ui-testing")
            ? 30
            : FondMotion.Duration.undoWindow
    }

    private struct TimerIdentity: Equatable {
        let entryID: UUID
        let isUndoInFlight: Bool
        let automaticallyDismisses: Bool
        let hasFailure: Bool
    }

    private var timerIdentity: TimerIdentity {
        TimerIdentity(
            entryID: entry.id,
            isUndoInFlight: isUndoInFlight,
            automaticallyDismisses: automaticallyDismisses,
            hasFailure: failure != nil
        )
    }

    private var formattedCalories: String {
        entry.calories.rounded().formatted(.number.precision(.fractionLength(0)))
    }
}
