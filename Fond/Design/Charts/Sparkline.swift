import SwiftUI

/// A small trend shape beside a metric's value.
///
/// Two forms, because two kinds of data read differently at this size: a line
/// for continuous series, and bars for nightly readings where a missing night is
/// itself information. A gap drawn as zero would claim someone slept nothing.
struct Sparkline: View {
    enum Style: Equatable {
        case line(Color)
        case bars(Color)
    }

    /// Oldest to newest. `nil` marks a reading that was never taken.
    let points: [Double?]
    let style: Style

    var body: some View {
        GeometryReader { proxy in
            switch style {
            case .line(let color):
                line(in: proxy.size, color: color)
            case .bars(let color):
                bars(in: proxy.size, color: color)
            }
        }
        .frame(width: 160, height: 44)
        .accessibilityHidden(true)
    }

    private var maximum: Double {
        max(points.compactMap { $0 }.max() ?? 1, 1)
    }

    // MARK: - Line

    @ViewBuilder
    private func line(in size: CGSize, color: Color) -> some View {
        let known = points.enumerated().compactMap { index, value in
            value.map { (index, $0) }
        }

        if known.count >= 2 {
            Path { path in
                for (offset, entry) in known.enumerated() {
                    let point = position(index: entry.0, value: entry.1, in: size)
                    if offset == 0 {
                        path.move(to: point)
                    } else {
                        path.addLine(to: point)
                    }
                }
            }
            .stroke(color, style: StrokeStyle(lineWidth: 2.2, lineCap: .round, lineJoin: .round))
        }
    }

    private func position(index: Int, value: Double, in size: CGSize) -> CGPoint {
        let step = points.count > 1 ? size.width / CGFloat(points.count - 1) : 0
        return CGPoint(
            x: step * CGFloat(index),
            y: size.height * (1 - CGFloat(value / maximum))
        )
    }

    // MARK: - Bars

    private func bars(in size: CGSize, color: Color) -> some View {
        let width: CGFloat = 12
        let spacing = points.count > 1
            ? max((size.width - width * CGFloat(points.count)) / CGFloat(points.count - 1), 1)
            : 0

        return HStack(alignment: .bottom, spacing: spacing) {
            ForEach(Array(points.enumerated()), id: \.offset) { _, value in
                Capsule()
                    // A missing night keeps a hairline stub so the gap is visible
                    // as absence rather than reading as a zero-height night.
                    .fill(value == nil ? FondColor.hairline : color)
                    .frame(
                        width: width,
                        height: max(size.height * CGFloat((value ?? 0) / maximum), 3)
                    )
            }
        }
        .frame(width: size.width, height: size.height, alignment: .bottom)
    }
}
