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
    let onUndo: () -> Void
    let onDismiss: () -> Void

    var body: some View {
        HStack(spacing: FondMetrics.Space.step12) {
            Text("Logged \(entry.name) · \(formattedCalories) kcal")
                .fondType(FondTypography.body(size: 14))
                .foregroundStyle(FondColor.textBodyWarm)
                .fixedSize(horizontal: false, vertical: true)

            Spacer(minLength: 0)

            Button("Undo", action: onUndo)
                .fondType(FondTypography.actionLabel(size: 13.5))
                .foregroundStyle(FondColor.brass)
                .frame(minHeight: FondMetrics.minimumTapTarget)
                .accessibilityIdentifier("undo-log")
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
        .task(id: entry.id) {
            try? await Task.sleep(for: .seconds(FondMotion.Duration.undoWindow))
            guard !Task.isCancelled else { return }
            onDismiss()
        }
    }

    private var formattedCalories: String {
        entry.calories.rounded().formatted(.number.precision(.fractionLength(0)))
    }
}
