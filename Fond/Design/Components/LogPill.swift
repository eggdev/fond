import SwiftUI

/// The floating log affordance that sits above the tab bar.
///
/// Its label carries the day's state so the primary action doubles as a status
/// readout. Over target it drops the brass fill for a neutral treatment: the
/// design is explicit that going over is not framed as failure, and a bright
/// call-to-action on a coral state would read as an alarm.
struct LogPill: View {
    let balance: CalorieBalance
    let action: () -> Void
    var longPressAction: (() -> Void)?

    var body: some View {
        Button(action: action) {
            HStack(spacing: FondMetrics.Space.step8) {
                Image(systemName: "plus")
                    .font(.footnote.weight(.bold))
                    .accessibilityHidden(true)
                Text(label)
                    .fondType(FondTypography.actionLabel())
            }
            .foregroundStyle(foreground)
            .padding(.horizontal, FondMetrics.Space.step24)
            .frame(minHeight: FondMetrics.minimumTapTarget)
            .background(background)
            .clipShape(Capsule())
            .overlay { Capsule().stroke(borderColor, lineWidth: 1) }
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(accessibilityLabel)
        .accessibilityHint("Returns to live Today and focuses quick log")
        .accessibilityIdentifier("log-pill")
        .onLongPressGesture { longPressAction?() }
    }

    /// `Log · 1,160 left` / `Log · 180 over` / `Log` before a target exists.
    var label: String {
        switch balance {
        case .remaining(let kcal):
            "Log · \(Self.format(kcal)) left"
        case .over(let kcal):
            "Log · \(Self.format(kcal)) over"
        case .unknown:
            "Log"
        }
    }

    private var accessibilityLabel: String {
        switch balance {
        case .remaining(let kcal):
            "Log a meal. \(Self.format(kcal)) calories left today."
        case .over(let kcal):
            "Log a meal. \(Self.format(kcal)) calories over target today."
        case .unknown:
            "Log a meal."
        }
    }

    private var isOverTarget: Bool {
        if case .over = balance { return true }
        return false
    }

    private var foreground: Color {
        isOverTarget ? FondColor.textBodyWarm : FondColor.canvas
    }

    private var background: Color {
        isOverTarget ? FondColor.hairline : FondColor.brass
    }

    private var borderColor: Color {
        isOverTarget ? FondColor.borderStrong : .clear
    }

    private static func format(_ kcal: Double) -> String {
        kcal.rounded().formatted(.number.precision(.fractionLength(0)))
    }
}
