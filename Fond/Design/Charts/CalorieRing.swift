import SwiftUI

/// The calorie progress ring.
///
/// Progress is uncapped by design — going over is a real state the app shows
/// rather than hides. The main arc clamps at a full turn and a second, inset arc
/// carries the overshoot, so the ring never wraps over itself and becomes
/// unreadable.
struct CalorieRing: View {
    let consumed: Double
    let target: Double
    var diameter: CGFloat = 92
    var lineWidth: CGFloat = 10

    /// Fraction of target consumed, uncapped. 1.08 means eight percent over.
    var progress: Double {
        guard target > 0, target.isFinite, consumed.isFinite, consumed > 0 else { return 0 }
        return consumed / target
    }

    var isOverTarget: Bool { progress > 1 }

    /// How far past the target, as a fraction, clamped to one extra turn.
    var overshoot: Double { min(max(progress - 1, 0), 1) }

    private var tint: Color {
        isOverTarget ? FondColor.State.needsCare : FondColor.brass
    }

    var body: some View {
        ZStack {
            Circle()
                .stroke(FondColor.hairline, lineWidth: lineWidth)

            Circle()
                .trim(from: 0, to: min(progress, 1))
                .stroke(tint, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
                .rotationEffect(.degrees(-90))

            if isOverTarget {
                Circle()
                    .trim(from: 0, to: overshoot)
                    .stroke(tint, style: StrokeStyle(lineWidth: 5, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                    .padding(lineWidth + 6)
            }
        }
        .frame(width: diameter, height: diameter)
        .accessibilityHidden(true)
    }
}
